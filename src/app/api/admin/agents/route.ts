import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { resolveVipProgress, parseAgentConfig } from "@/lib/vip-tiers";
import { recalculateAgentVipLevel } from "@/server/agent-pricing";
import { writeAdminLog } from "@/server/admin-log";
import { generateAffCode, hashPassword, requireRole } from "@/server/auth";
import { getSetting } from "@/server/settings";

const postSchema = z.object({
  mode: z.enum(["create", "promote"]),
  email: z.string().email(),
  nickname: z.string().trim().max(40).optional(),
  password: z.string().min(6).max(64).optional(),
  role: z.enum(["AGENT", "SUPER_AGENT"]),
  parentAgentId: z.string().nullable().optional(),
  customFloorDiscountPercent: z.number().min(0).max(20).optional(),
});

const patchSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["USER", "AGENT", "SUPER_AGENT"]).optional(),
  parentAgentId: z.string().nullable().optional(),
  status: z.enum(["ACTIVE", "BANNED"]).optional(),
  customFloorDiscountPercent: z.number().min(0).max(20).optional(),
});

async function loadAgentsPayload() {
  const [agents, system] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ["AGENT", "SUPER_AGENT"] } },
      orderBy: [{ role: "desc" }, { totalSalesVolume: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        status: true,
        affCode: true,
        vipLevel: true,
        totalSalesVolume: true,
        commissionBalance: true,
        parentAgentId: true,
        parentAgent: { select: { id: true, email: true, nickname: true, affCode: true } },
        agentConfig: true,
        createdAt: true,
        _count: {
          select: {
            subAgents: true,
            agentOrders: true,
            commissions: true,
          },
        },
      },
    }),
    getSetting("agentSystem"),
  ]);

  const superAgents = agents
    .filter((a) => a.role === "SUPER_AGENT")
    .map((a) => ({
      id: a.id,
      email: a.email,
      nickname: a.nickname,
      affCode: a.affCode,
      vipLevel: a.vipLevel,
    }));

  return {
    superAgents,
    vipTiers: system.vipTiers,
    agents: agents.map((a) => {
      const cfg = parseAgentConfig(a.agentConfig);
      const progress = resolveVipProgress(Number(a.totalSalesVolume), system.vipTiers);
      return {
        id: a.id,
        email: a.email,
        nickname: a.nickname,
        role: a.role as "AGENT" | "SUPER_AGENT",
        status: a.status,
        affCode: a.affCode,
        vipLevel: a.vipLevel,
        vipTitle: progress.current.name,
        totalSalesVolume: Number(a.totalSalesVolume),
        commissionBalance: Number(a.commissionBalance),
        parentAgentId: a.parentAgentId,
        parentAgent: a.parentAgent,
        customFloorDiscountPercent: cfg.customFloorDiscountPercent,
        brandEnabled: cfg.brand.enabled,
        brandShopName: cfg.brand.shopName,
        subAgentCount: a._count.subAgents,
        referralOrderCount: a._count.agentOrders,
        commissionCount: a._count.commissions,
        createdAt: a.createdAt.toISOString(),
      };
    }),
  };
}

export async function GET() {
  try {
    await requireRole("ADMIN");
    return NextResponse.json(await loadAgentsPayload());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = postSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    let resolvedParentId: string | null = null;
    if (body.role === "AGENT" && body.parentAgentId) {
      const parent = await prisma.user.findUnique({
        where: { id: body.parentAgentId },
        select: { id: true, role: true },
      });
      if (!parent || parent.role !== "SUPER_AGENT") {
        return NextResponse.json({ error: "指定的上级必须是超级代理商" }, { status: 400 });
      }
      resolvedParentId = parent.id;
    }

    const customDiscount = body.customFloorDiscountPercent ?? 0;

    if (body.mode === "create") {
      if (!body.password) {
        return NextResponse.json({ error: "新建账号请填写初始密码" }, { status: 400 });
      }
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "该邮箱已存在，请切换为「将现有用户设为代理」" }, { status: 409 });
      }

      let affCode = generateAffCode();
      for (let i = 0; i < 6; i++) {
        const clash = await prisma.user.findUnique({ where: { affCode } });
        if (!clash) break;
        affCode = generateAffCode();
      }

      const passwordHash = await hashPassword(body.password);
      const initCfg = parseAgentConfig({ customFloorDiscountPercent: customDiscount });

      const created = await prisma.user.create({
        data: {
          email,
          passwordHash,
          nickname: body.nickname?.trim() || email.split("@")[0],
          role: body.role,
          status: "ACTIVE",
          emailVerified: true,
          affCode,
          parentAgentId: resolvedParentId,
          referrerId: resolvedParentId,
          vipLevel: 1,
          agentConfig: initCfg as unknown as Prisma.InputJsonValue,
        },
      });

      await writeAdminLog({
        userId: admin.id,
        action: "AGENT_CREATE",
        target: `${created.id}:${body.role}`,
        detail: { email, role: body.role, parentAgentId: resolvedParentId },
        ip: getClientIp(req),
      });
    } else {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (!existing) {
        return NextResponse.json({ error: "未找到该邮箱对应的注册账号" }, { status: 404 });
      }
      if (existing.role === "ADMIN" || existing.role === "STAFF") {
        return NextResponse.json({ error: "管理员与客服账号不能直接转为代理" }, { status: 400 });
      }
      if (resolvedParentId === existing.id) {
        return NextResponse.json({ error: "不能将自己设为上级" }, { status: 400 });
      }

      const prevCfg = parseAgentConfig(existing.agentConfig);
      const nextCfg = { ...prevCfg, customFloorDiscountPercent: customDiscount };

      if (body.role === "AGENT") {
        await prisma.user.updateMany({
          where: { parentAgentId: existing.id },
          data: { parentAgentId: null },
        });
      }

      await prisma.user.update({
        where: { id: existing.id },
        data: {
          role: body.role,
          parentAgentId: body.role === "SUPER_AGENT" ? null : resolvedParentId,
          ...(body.nickname?.trim() ? { nickname: body.nickname.trim() } : {}),
          agentConfig: nextCfg as unknown as Prisma.InputJsonValue,
        },
      });

      await recalculateAgentVipLevel(prisma, existing.id);

      await writeAdminLog({
        userId: admin.id,
        action: "AGENT_PROMOTE",
        target: `${existing.id}:${body.role}`,
        detail: { email, role: body.role, parentAgentId: resolvedParentId },
        ip: getClientIp(req),
      });
    }

    return NextResponse.json(await loadAgentsPayload());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = patchSchema.parse(await req.json());

    const target = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!target) {
      return NextResponse.json({ error: "代理账号不存在" }, { status: 404 });
    }
    if (target.role === "ADMIN" || target.role === "STAFF") {
      return NextResponse.json({ error: "无权在此修改管理员或客服账号" }, { status: 400 });
    }

    const nextRole = body.role ?? (target.role as "USER" | "AGENT" | "SUPER_AGENT");
    let nextParentId =
      nextRole === "SUPER_AGENT" || nextRole === "USER"
        ? null
        : body.parentAgentId !== undefined
          ? body.parentAgentId
          : target.parentAgentId;

    if (nextParentId === target.id) {
      return NextResponse.json({ error: "不能将自己设为上级超代" }, { status: 400 });
    }
    if (nextParentId) {
      const parent = await prisma.user.findUnique({
        where: { id: nextParentId },
        select: { id: true, role: true },
      });
      if (!parent || parent.role !== "SUPER_AGENT") {
        return NextResponse.json({ error: "上级必须是超级代理商" }, { status: 400 });
      }
    } else {
      nextParentId = null;
    }

    if (nextRole !== "SUPER_AGENT") {
      await prisma.user.updateMany({
        where: { parentAgentId: target.id },
        data: { parentAgentId: null },
      });
    }

    const prevCfg = parseAgentConfig(target.agentConfig);
    const nextCfg =
      body.customFloorDiscountPercent !== undefined
        ? { ...prevCfg, customFloorDiscountPercent: body.customFloorDiscountPercent }
        : prevCfg;

    await prisma.user.update({
      where: { id: target.id },
      data: {
        role: nextRole,
        parentAgentId: nextParentId,
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.customFloorDiscountPercent !== undefined
          ? { agentConfig: nextCfg as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });

    if (nextRole === "AGENT" || nextRole === "SUPER_AGENT") {
      await recalculateAgentVipLevel(prisma, target.id);
    }

    await writeAdminLog({
      userId: admin.id,
      action: "AGENT_UPDATE",
      target: target.id,
      detail: body,
      ip: getClientIp(req),
    });

    return NextResponse.json(await loadAgentsPayload());
  } catch (err) {
    return handleApiError(err);
  }
}
