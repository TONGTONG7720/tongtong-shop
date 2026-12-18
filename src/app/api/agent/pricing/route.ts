import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { parseAgentConfig } from "@/lib/vip-tiers";
import { requireAgent } from "@/server/auth";
import { getAgentPricingCatalog } from "@/server/agent-portal";
import { resolveBatchSkuPricing, type AgentContextUser, type StorefrontAgentContext } from "@/server/agent-pricing";

const batchSchema = z.object({
  action: z.literal("batch"),
  subMarkupMode: z.enum(["percent", "fixed"]).optional(),
  subMarkupValue: z.number().min(0).max(5000).optional(),
  retailMarkupMode: z.enum(["percent", "fixed"]),
  retailMarkupValue: z.number().min(0).max(5000),
});

const skuSchema = z.object({
  action: z.literal("sku"),
  skuId: z.string().min(1),
  subAgentPrice: z.number().positive().max(100000).nullable().optional(),
  retailPrice: z.number().positive().max(100000).nullable().optional(),
});

const resetSkuSchema = z.object({
  action: z.literal("reset_sku"),
  skuId: z.string().min(1),
});

const putSchema = z.discriminatedUnion("action", [batchSchema, skuSchema, resetSkuSchema]);

export async function GET() {
  try {
    const agent = await requireAgent("AGENT");
    const data = await getAgentPricingCatalog(agent);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const agent = await requireAgent("AGENT");
    const body = putSchema.parse(await req.json());

    if (body.action === "batch") {
      const prev = parseAgentConfig(agent.agentConfig);
      const next = {
        ...prev,
        ...(agent.role === "SUPER_AGENT"
          ? {
              subMarkupMode: body.subMarkupMode ?? prev.subMarkupMode,
              subMarkupValue: body.subMarkupValue ?? prev.subMarkupValue,
            }
          : {}),
        retailMarkupMode: body.retailMarkupMode,
        retailMarkupValue: body.retailMarkupValue,
      };
      await prisma.user.update({
        where: { id: agent.id },
        data: { agentConfig: next as unknown as Prisma.InputJsonValue },
      });
      return NextResponse.json(await getAgentPricingCatalog({ ...agent, agentConfig: next as unknown as Prisma.JsonValue }));
    }

    if (body.action === "reset_sku") {
      await prisma.agentSkuPrice.deleteMany({
        where: { agentKey: agent.id, skuId: body.skuId },
      });
      return NextResponse.json(await getAgentPricingCatalog(agent));
    }

    // action === "sku"
    const sku = await prisma.sku.findFirst({
      where: { id: body.skuId, status: "ACTIVE", product: { status: "ACTIVE" } },
      select: {
        id: true,
        price: true,
        originalPrice: true,
        product: { select: { supplierConfig: true } },
      },
    });
    if (!sku) {
      return NextResponse.json({ error: "商品规格不存在或已下架" }, { status: 404 });
    }

    let superAgentRow: AgentContextUser | null = null;
    if (agent.role === "SUPER_AGENT") {
      superAgentRow = {
        id: agent.id,
        role: agent.role,
        affCode: agent.affCode,
        nickname: agent.nickname,
        vipLevel: agent.vipLevel,
        parentAgentId: agent.parentAgentId,
        agentConfig: agent.agentConfig,
      };
    } else if (agent.parentAgentId) {
      const parent = await prisma.user.findUnique({
        where: { id: agent.parentAgentId },
        select: {
          id: true,
          role: true,
          status: true,
          affCode: true,
          nickname: true,
          vipLevel: true,
          parentAgentId: true,
          agentConfig: true,
        },
      });
      if (parent && parent.status === "ACTIVE" && parent.role === "SUPER_AGENT") {
        superAgentRow = {
          id: parent.id,
          role: parent.role,
          affCode: parent.affCode,
          nickname: parent.nickname,
          vipLevel: parent.vipLevel,
          parentAgentId: parent.parentAgentId,
          agentConfig: parent.agentConfig,
        };
      }
    }

    const context: StorefrontAgentContext = {
      mode: "AGENT_SELF",
      buyerRole: agent.role,
      displayAgent: {
        id: agent.id,
        role: agent.role,
        affCode: agent.affCode,
        nickname: agent.nickname,
        vipLevel: agent.vipLevel,
        parentAgentId: agent.parentAgentId,
        agentConfig: agent.agentConfig,
      },
      superAgent: superAgentRow,
      brand: null,
    };

    const resolvedMap = await resolveBatchSkuPricing([sku], context);
    const resolved = resolvedMap.get(sku.id);
    if (!resolved) {
      return NextResponse.json({ error: "价格计算失败" }, { status: 500 });
    }

    if (agent.role === "SUPER_AGENT") {
      const floor = resolved.tierPrices.effectiveSuperFloor;
      const nextSub = body.subAgentPrice !== undefined ? body.subAgentPrice : undefined;
      const nextRetail = body.retailPrice !== undefined ? body.retailPrice : undefined;

      if (nextSub !== undefined && nextSub !== null && nextSub < floor) {
        return NextResponse.json(
          { error: `子代理拿货价不得低于您的进货底价 ¥${floor.toFixed(2)}` },
          { status: 400 }
        );
      }
      const effectiveSubFloor = nextSub !== undefined && nextSub !== null ? nextSub : floor;
      if (nextRetail !== undefined && nextRetail !== null && nextRetail < effectiveSubFloor) {
        return NextResponse.json(
          { error: `零售挂牌价不得低于底价 ¥${effectiveSubFloor.toFixed(2)}` },
          { status: 400 }
        );
      }

      const existing = await prisma.agentSkuPrice.findUnique({
        where: { agentKey_skuId: { agentKey: agent.id, skuId: sku.id } },
      });
      const finalSub = nextSub === undefined ? existing?.subAgentPrice ?? null : nextSub !== null ? new Prisma.Decimal(nextSub.toFixed(2)) : null;
      const finalRetail = nextRetail === undefined ? existing?.retailPrice ?? null : nextRetail !== null ? new Prisma.Decimal(nextRetail.toFixed(2)) : null;

      if (finalSub === null && finalRetail === null) {
        await prisma.agentSkuPrice.deleteMany({ where: { agentKey: agent.id, skuId: sku.id } });
      } else {
        await prisma.agentSkuPrice.upsert({
          where: { agentKey_skuId: { agentKey: agent.id, skuId: sku.id } },
          create: {
            agentKey: agent.id,
            agentId: agent.id,
            skuId: sku.id,
            subAgentPrice: finalSub,
            retailPrice: finalRetail,
          },
          update: {
            subAgentPrice: finalSub,
            retailPrice: finalRetail,
          },
        });
      }
    } else {
      const floor = resolved.tierPrices.subAgentPrice;
      const nextRetail = body.retailPrice;
      if (nextRetail !== undefined && nextRetail !== null && nextRetail < floor) {
        return NextResponse.json(
          { error: `零售推广价不得低于您的拿货成本 ¥${floor.toFixed(2)}` },
          { status: 400 }
        );
      }
      if (nextRetail === null || nextRetail === undefined) {
        await prisma.agentSkuPrice.deleteMany({ where: { agentKey: agent.id, skuId: sku.id } });
      } else {
        const retailDec = new Prisma.Decimal(nextRetail.toFixed(2));
        await prisma.agentSkuPrice.upsert({
          where: { agentKey_skuId: { agentKey: agent.id, skuId: sku.id } },
          create: {
            agentKey: agent.id,
            agentId: agent.id,
            skuId: sku.id,
            retailPrice: retailDec,
          },
          update: {
            subAgentPrice: null,
            retailPrice: retailDec,
          },
        });
      }
    }

    return NextResponse.json(await getAgentPricingCatalog(agent));
  } catch (err) {
    return handleApiError(err);
  }
}
