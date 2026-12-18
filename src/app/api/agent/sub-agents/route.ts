import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { generateAffCode, hashPassword, requireAgent } from "@/server/auth";
import { getAgentSubAgentsData } from "@/server/agent-portal";
import { checkRateLimit } from "@/server/ratelimit";

const createSchema = z.object({
  email: z.string().email(),
  nickname: z.string().trim().min(1).max(40).optional(),
  password: z.string().min(6).max(64),
});

const patchSchema = z.object({
  subAgentId: z.string().min(1),
  status: z.enum(["ACTIVE", "BANNED"]).optional(),
  nickname: z.string().trim().min(1).max(40).optional(),
});

export async function GET() {
  try {
    const superAgent = await requireAgent("SUPER_AGENT");
    return NextResponse.json(await getAgentSubAgentsData(superAgent));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const superAgent = await requireAgent("SUPER_AGENT");
    const rl = await checkRateLimit(`agent:create-sub:${superAgent.id}`, 15, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "开通子代理过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = createSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "该邮箱已存在账号；如需将已有用户绑为子代理，请让对方注册或联系超管调整" },
        { status: 409 }
      );
    }

    let affCode = generateAffCode();
    for (let i = 0; i < 6; i++) {
      const clash = await prisma.user.findUnique({ where: { affCode } });
      if (!clash) break;
      affCode = generateAffCode();
    }

    const passwordHash = await hashPassword(body.password);
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        nickname: body.nickname || email.split("@")[0],
        role: "AGENT",
        status: "ACTIVE",
        emailVerified: true,
        affCode,
        referrerId: superAgent.id,
        parentAgentId: superAgent.id,
        vipLevel: 1,
      },
    });

    return NextResponse.json(await getAgentSubAgentsData(superAgent));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const superAgent = await requireAgent("SUPER_AGENT");
    const body = patchSchema.parse(await req.json());

    const target = await prisma.user.findFirst({
      where: { id: body.subAgentId, parentAgentId: superAgent.id },
      select: { id: true },
    });
    if (!target) {
      return NextResponse.json({ error: "无权操作或该子代理不存在" }, { status: 404 });
    }

    await prisma.user.update({
      where: { id: target.id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.nickname !== undefined ? { nickname: body.nickname } : {}),
      },
    });

    return NextResponse.json(await getAgentSubAgentsData(superAgent));
  } catch (err) {
    return handleApiError(err);
  }
}
