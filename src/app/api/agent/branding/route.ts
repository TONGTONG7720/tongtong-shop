import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { parseAgentConfig } from "@/lib/vip-tiers";
import { requireAgent } from "@/server/auth";

const brandSchema = z.object({
  enabled: z.boolean(),
  shopName: z.string().trim().max(48).default(""),
  shopNameEn: z.string().trim().max(64).default(""),
  announcement: z.string().trim().max(160).default(""),
  wechatId: z.string().trim().max(64).default(""),
  qrCodeUrl: z.string().trim().max(500).default(""),
  serviceHours: z.string().trim().max(80).default("每日 09:00 - 24:00 实时响应"),
  footerNote: z.string().trim().max(160).default(""),
});

export async function GET() {
  try {
    const agent = await requireAgent("AGENT");
    const cfg = parseAgentConfig(agent.agentConfig);
    return NextResponse.json({
      affCode: agent.affCode,
      brand: cfg.brand,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const agent = await requireAgent("AGENT");
    const body = brandSchema.parse(await req.json());

    if (body.enabled && !body.shopName.trim()) {
      return NextResponse.json({ error: "开启独立店面后请填写店铺名称" }, { status: 400 });
    }

    const prev = parseAgentConfig(agent.agentConfig);
    const mergedRaw = {
      ...prev,
      brand: body,
    };
    const normalized = parseAgentConfig(mergedRaw);

    await prisma.user.update({
      where: { id: agent.id },
      data: { agentConfig: normalized as unknown as Prisma.InputJsonValue },
    });

    return NextResponse.json({
      affCode: agent.affCode,
      brand: normalized.brand,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
