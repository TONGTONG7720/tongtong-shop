import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { hashPassword, requireUser, verifyPassword } from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  nickname: z.string().min(1).max(40).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(100).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const rl = await checkRateLimit(`user:profile:${user.id}`, 15, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "操作过于频繁，请稍后再试" }, { status: 429 });
    }
    const body = schema.parse(await req.json());

    const data: { nickname?: string; passwordHash?: string } = {};
    if (body.nickname !== undefined) {
      data.nickname = body.nickname.trim();
    }
    if (body.newPassword) {
      if (!body.currentPassword) {
        return NextResponse.json({ error: "请输入当前密码" }, { status: 400 });
      }
      const ok = await verifyPassword(body.currentPassword, user.passwordHash);
      if (!ok) {
        return NextResponse.json({ error: "当前密码错误" }, { status: 400 });
      }
      data.passwordHash = await hashPassword(body.newPassword);
    }

    await prisma.user.update({
      where: { id: user.id },
      data,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
