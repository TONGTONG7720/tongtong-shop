import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { resolveSkuSource } from "@/lib/supplier-sources";
import { computeTierPrices, normalizeVipTiers } from "@/lib/vip-tiers";
import { writeAdminLog } from "@/server/admin-log";
import { requireRole } from "@/server/auth";
import { getSetting, setSetting } from "@/server/settings";

const systemPutSchema = z.object({
  action: z.literal("system"),
  superAgentFloorMode: z.enum(["cost_markup", "retail_discount"]),
  superAgentFloorValue: z.number().min(0).max(200),
  standaloneAgentMarkupPercent: z.number().min(0).max(200),
  vipTiers: z.array(
    z.object({
      level: z.number().int().min(1).max(10),
      name: z.string().trim().min(1).max(24),
      minVolume: z.number().min(0).max(100_000_000),
      floorDiscountPercent: z.number().min(0).max(20),
      commissionBonusPercent: z.number().min(0).max(20),
      freezeDays: z.number().int().min(0).max(30),
    })
  ),
});

const skuFloorPutSchema = z.object({
  action: z.literal("sku_floor"),
  skuId: z.string().min(1),
  floorPrice: z.number().positive().max(100000).nullable(),
});

const putSchema = z.discriminatedUnion("action", [systemPutSchema, skuFloorPutSchema]);

async function loadConfigPayload() {
  const [system, products, platformOverrides] = await Promise.all([
    getSetting("agentSystem"),
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        brand: true,
        supplierConfig: true,
        category: { select: { name: true } },
        skus: {
          where: { status: "ACTIVE" },
          orderBy: [{ sort: "asc" }, { price: "asc" }],
          select: { id: true, name: true, price: true },
        },
      },
    }),
    prisma.agentSkuPrice.findMany({
      where: { agentKey: "PLATFORM" },
    }),
  ]);

  const overrideMap = new Map(platformOverrides.map((o) => [o.skuId, o]));

  const skus = products.flatMap((p) =>
    p.skus.map((s) => {
      const retailPrice = Number(s.price);
      const src = resolveSkuSource(p.supplierConfig, s.id);
      const parsedCost = src.costPrice ? Number(src.costPrice) : NaN;
      const upstreamCost = Number.isFinite(parsedCost) && parsedCost > 0 ? parsedCost : null;
      const override = overrideMap.get(s.id);
      const floorOverride = override?.floorPrice ? Number(override.floorPrice) : null;
      const computed = computeTierPrices({
        baseRetailPrice: retailPrice,
        upstreamCost,
        system,
        platformFloorOverride: floorOverride,
      });

      return {
        skuId: s.id,
        productName: p.name,
        categoryName: p.category.name,
        skuName: s.name,
        retailPrice,
        upstreamCost,
        platformFloorOverride: floorOverride,
        computedSuperFloor: computed.platformSuperFloor,
      };
    })
  );

  return {
    settings: system,
    skus,
  };
}

export async function GET() {
  try {
    await requireRole("ADMIN");
    return NextResponse.json(await loadConfigPayload());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = putSchema.parse(await req.json());

    if (body.action === "system") {
      const normalized = await setSetting("agentSystem", {
        superAgentFloorMode: body.superAgentFloorMode,
        superAgentFloorValue: body.superAgentFloorValue,
        standaloneAgentMarkupPercent: body.standaloneAgentMarkupPercent,
        vipTiers: normalizeVipTiers(body.vipTiers),
      });

      await writeAdminLog({
        userId: admin.id,
        action: "AGENT_SYSTEM_CONFIG",
        target: "agentSystem",
        detail: {
          mode: normalized.superAgentFloorMode,
          floorVal: normalized.superAgentFloorValue,
          standaloneMarkup: normalized.standaloneAgentMarkupPercent,
        },
        ip: getClientIp(req),
      });

      return NextResponse.json(await loadConfigPayload());
    }

    // action === "sku_floor"
    const sku = await prisma.sku.findFirst({
      where: { id: body.skuId, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        product: { select: { supplierConfig: true } },
      },
    });
    if (!sku) {
      return NextResponse.json({ error: "规格不存在" }, { status: 404 });
    }

    const src = resolveSkuSource(sku.product.supplierConfig, sku.id);
    const parsedCost = src.costPrice ? Number(src.costPrice) : NaN;
    const upstreamCost = Number.isFinite(parsedCost) && parsedCost > 0 ? parsedCost : null;

    if (body.floorPrice !== null) {
      if (upstreamCost && body.floorPrice < upstreamCost) {
        return NextResponse.json(
          { error: `平台超代底价不得低于上游采购成本 ¥${upstreamCost.toFixed(2)}` },
          { status: 400 }
        );
      }
      await prisma.agentSkuPrice.upsert({
        where: { agentKey_skuId: { agentKey: "PLATFORM", skuId: sku.id } },
        create: {
          agentKey: "PLATFORM",
          skuId: sku.id,
          floorPrice: new Prisma.Decimal(body.floorPrice.toFixed(2)),
        },
        update: {
          floorPrice: new Prisma.Decimal(body.floorPrice.toFixed(2)),
        },
      });
    } else {
      await prisma.agentSkuPrice.deleteMany({
        where: { agentKey: "PLATFORM", skuId: sku.id },
      });
    }

    await writeAdminLog({
      userId: admin.id,
      action: "AGENT_SKU_FLOOR_UPDATE",
      target: sku.id,
      detail: { floorPrice: body.floorPrice },
      ip: getClientIp(req),
    });

    return NextResponse.json(await loadConfigPayload());
  } catch (err) {
    return handleApiError(err);
  }
}
