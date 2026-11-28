import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { getSetting } from "@/server/settings";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const security = await getSetting("security");
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);

    const [
      todayOrders,
      recent30dOrders,
      latestOrders,
      pendingManualCount,
      attentionOrdersCount,
      pendingWithdrawalsCount,
      openTicketsCount,
      totalUsersCount,
      activeProductsCount,
      frozenCommissions,
      availableCommissions,
      skus,
    ] = await Promise.all([
      prisma.order.findMany({
        where: {
          createdAt: { gte: todayStart },
          status: { in: ["PAID", "PROCESSING", "COMPLETED"] },
        },
        select: { totalAmount: true },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: thirtyDaysAgo },
          status: { in: ["PAID", "PROCESSING", "COMPLETED"] },
        },
        select: { totalAmount: true, createdAt: true, deliveryType: true },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          orderNo: true,
          deliveryType: true,
          quantity: true,
          totalAmount: true,
          status: true,
          guestEmail: true,
          createdAt: true,
          user: { select: { email: true } },
          sku: { select: { name: true, product: { select: { name: true } } } },
        },
      }),
      prisma.order.count({
        where: { deliveryType: "MANUAL", status: "PROCESSING" },
      }),
      prisma.order.count({
        where: { needsAttention: true },
      }),
      prisma.withdrawal.count({
        where: { status: "PENDING" },
      }),
      prisma.ticket.count({
        where: { status: { in: ["OPEN", "REPLIED"] } },
      }),
      prisma.user.count(),
      prisma.product.count({ where: { status: "ACTIVE" } }),
      prisma.commission.aggregate({
        where: { status: "FROZEN" },
        _sum: { amount: true },
      }),
      prisma.commission.aggregate({
        where: { status: "AVAILABLE" },
        _sum: { amount: true },
      }),
      prisma.sku.findMany({
        where: { status: "ACTIVE", product: { deliveryType: "CARD", status: "ACTIVE" } },
        include: {
          product: { select: { name: true } },
          _count: {
            select: {
              cardKeys: { where: { status: "AVAILABLE" } },
            },
          },
        },
      }),
    ]);

    const todayRevenue = todayOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);
    const monthRevenue = recent30dOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);

    const lowStockSkus = skus
      .filter((s) => s._count.cardKeys <= security.lowStockThreshold)
      .map((s) => ({
        id: s.id,
        name: `${s.product.name} - ${s.name}`,
        stock: s._count.cardKeys,
      }));

    // Daily chart series for 30 days
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key.slice(5), revenue: 0, orders: 0 });
    }
    const deliveryTotals: Record<string, { count: number; revenue: number }> = {
      CARD: { count: 0, revenue: 0 },
      MANUAL: { count: 0, revenue: 0 },
      SHARED: { count: 0, revenue: 0 },
      NEWAPI: { count: 0, revenue: 0 },
    };

    for (const o of recent30dOrders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenue = Number((bucket.revenue + Number(o.totalAmount)).toFixed(2));
        bucket.orders += 1;
      }
      if (deliveryTotals[o.deliveryType]) {
        deliveryTotals[o.deliveryType].count += 1;
        deliveryTotals[o.deliveryType].revenue = Number(
          (deliveryTotals[o.deliveryType].revenue + Number(o.totalAmount)).toFixed(2)
        );
      }
    }

    return NextResponse.json({
      todayRevenue: todayRevenue.toFixed(2),
      todayOrderCount: todayOrders.length,
      monthRevenue: monthRevenue.toFixed(2),
      monthOrderCount: recent30dOrders.length,
      pendingManualCount,
      attentionOrdersCount,
      pendingWithdrawalsCount,
      openTicketsCount,
      totalUsersCount,
      activeProductsCount,
      frozenCommissionTotal: (frozenCommissions._sum.amount ?? 0).toString(),
      availableCommissionTotal: (availableCommissions._sum.amount ?? 0).toString(),
      lowStockSkus,
      dailyChart: Array.from(dailyMap.values()),
      deliveryBreakdown: Object.entries(deliveryTotals).map(([type, stats]) => ({
        type,
        count: stats.count,
        revenue: stats.revenue,
      })),
      recentOrders: latestOrders.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        productName: o.sku?.product?.name ?? "商品",
        skuName: o.sku?.name ?? "",
        deliveryType: o.deliveryType,
        quantity: o.quantity,
        totalAmount: o.totalAmount.toString(),
        status: o.status,
        buyerEmail: o.user?.email ?? o.guestEmail ?? "游客",
        createdAt: o.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
