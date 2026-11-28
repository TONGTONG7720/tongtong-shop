import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const createStoreSchema = z.object({
  name: z.string().trim().min(1).max(80),
  adapterType: z.enum(["rainbow", "acgfaka", "generic_json", "sandbox"]),
  baseUrl: z.string().trim().default("https://sandbox.local"),
  merchantId: z.string().trim().min(1).max(120),
  apiKey: z.string().trim().min(1).max(255),
  lowBalanceThreshold: z.number().min(0).max(100000).default(50),
  priority: z.number().int().min(0).max(999).default(0),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  extraConfig: z.record(z.string(), z.unknown()).optional().nullable(),
});

export async function GET() {
  try {
    await requireRole("ADMIN");

    const [stores, mappings, recentLogs, cardSkus] = await Promise.all([
      prisma.upstreamStore.findMany({
        orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
        include: {
          _count: { select: { mappings: true, orderLogs: true } },
        },
      }),
      prisma.skuSupplierMap.findMany({
        orderBy: [{ skuId: "asc" }, { createdAt: "desc" }],
        include: {
          store: {
            select: {
              id: true,
              name: true,
              adapterType: true,
              status: true,
              cachedBalance: true,
            },
          },
          sku: {
            select: {
              id: true,
              name: true,
              price: true,
              product: { select: { name: true, slug: true } },
            },
          },
        },
      }),
      prisma.upstreamOrderLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          store: { select: { name: true, adapterType: true } },
          order: { select: { orderNo: true, status: true } },
        },
      }),
      prisma.sku.findMany({
        where: { product: { deliveryType: "CARD" } },
        orderBy: [{ product: { sort: "asc" } }, { sort: "asc" }],
        select: {
          id: true,
          name: true,
          price: true,
          status: true,
          product: { select: { id: true, name: true, slug: true } },
          _count: { select: { cardKeys: { where: { status: "AVAILABLE" } } } },
        },
      }),
    ]);

    const agg = await prisma.upstreamOrderLog.aggregate({
      where: { status: "SUCCESS" },
      _count: { _all: true },
      _sum: { profit: true, totalCost: true, saleAmount: true },
    });

    const totalBalance = stores.reduce(
      (sum, s) => sum + (s.cachedBalance ? Number(s.cachedBalance) : 0),
      0
    );

    return NextResponse.json({
      stores: stores.map((s) => ({
        ...s,
        cachedBalance: s.cachedBalance?.toString() ?? null,
        lowBalanceThreshold: s.lowBalanceThreshold.toString(),
      })),
      mappings: mappings.map((m) => ({
        ...m,
        maxUnitCost: m.maxUnitCost.toString(),
        fallbackCost: m.fallbackCost?.toString() ?? null,
        cachedPrice: m.cachedPrice?.toString() ?? null,
        store: {
          ...m.store,
          cachedBalance: m.store.cachedBalance?.toString() ?? null,
        },
        sku: {
          ...m.sku,
          price: m.sku.price.toString(),
        },
      })),
      recentLogs: recentLogs.map((l) => ({
        ...l,
        unitCost: l.unitCost.toString(),
        totalCost: l.totalCost.toString(),
        saleAmount: l.saleAmount.toString(),
        profit: l.profit.toString(),
      })),
      cardSkus: cardSkus.map((s) => ({
        ...s,
        price: s.price.toString(),
        localStock: s._count.cardKeys,
      })),
      summary: {
        storeCount: stores.length,
        activeStoreCount: stores.filter((s) => s.status === "ACTIVE").length,
        totalBalance: totalBalance.toFixed(2),
        mappingCount: mappings.length,
        successOrderCount: agg._count._all,
        totalProfit: (agg._sum.profit ? Number(agg._sum.profit) : 0).toFixed(2),
        totalCost: (agg._sum.totalCost ? Number(agg._sum.totalCost) : 0).toFixed(2),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = createStoreSchema.parse(await req.json());

    const extra = body.extraConfig ?? {};
    const initialMockBalance =
      body.adapterType === "sandbox" &&
      typeof extra.mockBalance === "number" &&
      Number.isFinite(extra.mockBalance)
        ? new Prisma.Decimal(extra.mockBalance.toFixed(2))
        : null;

    const store = await prisma.upstreamStore.create({
      data: {
        name: body.name,
        adapterType: body.adapterType,
        baseUrl: body.baseUrl,
        merchantId: body.merchantId,
        apiKey: body.apiKey,
        lowBalanceThreshold: new Prisma.Decimal(body.lowBalanceThreshold.toFixed(2)),
        priority: body.priority,
        status: body.status,
        extraConfig: (body.extraConfig as Prisma.InputJsonValue | undefined) ?? undefined,
        cachedBalance: initialMockBalance ?? undefined,
        balanceUpdatedAt: initialMockBalance ? new Date() : undefined,
      },
    });

    await writeAdminLog({
      userId: admin.id,
      action: "UPSTREAM_STORE_CREATE",
      target: store.id,
      detail: { name: store.name, adapterType: store.adapterType },
      ip: getClientIp(req),
    });

    return NextResponse.json(
      {
        store: {
          ...store,
          cachedBalance: store.cachedBalance?.toString() ?? null,
          lowBalanceThreshold: store.lowBalanceThreshold.toString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
