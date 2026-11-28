import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { UserOverviewClient } from "@/components/user-overview-client";

export const dynamic = "force-dynamic";

export default async function UserOverviewPage() {
  const user = await requireUser();
  const [
    affSettings,
    orderCount,
    completedOrderCount,
    activeSeatCount,
    openTicketCount,
    referralCount,
    frozenSum,
    recentOrders,
    activeSeats,
  ] = await Promise.all([
    getSetting("affiliate"),
    prisma.order.count({ where: { userId: user.id } }),
    prisma.order.count({ where: { userId: user.id, status: "COMPLETED" } }),
    prisma.sharedSeat.count({ where: { userId: user.id, status: "ACTIVE" } }),
    prisma.ticket.count({ where: { userId: user.id, status: { in: ["OPEN", "REPLIED"] } } }),
    prisma.user.count({ where: { referrerId: user.id } }),
    prisma.commission.aggregate({
      where: { agentId: user.id, status: "FROZEN" },
      _sum: { amount: true },
    }),
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.sharedSeat.findMany({
      where: { userId: user.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      take: 2,
      include: {
        account: {
          include: { product: { select: { name: true, slug: true } } },
        },
        order: { select: { orderNo: true } },
      },
    }),
  ]);

  const effectiveRate = Number(user.customCommissionRate ?? affSettings.defaultCommissionRate);

  return (
    <UserOverviewClient
      displayName={user.nickname || user.email.split("@")[0]}
      emailVerified={user.emailVerified}
      affCode={user.affCode}
      appUrl={process.env.APP_URL ?? "http://localhost:3000"}
      effectiveRatePct={(effectiveRate * 100).toFixed(0)}
      orderCount={orderCount}
      completedOrderCount={completedOrderCount}
      activeSeatCount={activeSeatCount}
      openTicketCount={openTicketCount}
      commissionBalance={user.commissionBalance.toFixed(2)}
      frozenAmount={Number(frozenSum._sum.amount ?? 0).toFixed(2)}
      referralCount={referralCount}
      minWithdrawAmount={affSettings.minWithdrawAmount}
      recentOrders={recentOrders.map((o) => {
        const snap = (o.productSnapshot as { productName?: string; skuName?: string }) ?? {};
        return {
          id: o.id,
          orderNo: o.orderNo,
          productName: snap.productName ?? "AI 会员服务",
          skuName: snap.skuName ?? "",
          deliveryType: o.deliveryType,
          totalAmount: o.totalAmount.toFixed(2),
          status: o.status,
          createdAtLabel: o.createdAt.toISOString().slice(0, 16).replace("T", " "),
        };
      })}
      activeSeats={activeSeats.map((s) => ({
        id: s.id,
        orderNo: s.order.orderNo,
        productName: s.account.product.name,
        productSlug: s.account.product.slug,
        username: s.account.username,
        password: s.account.password,
        endAtLabel: s.endAt ? s.endAt.toISOString().slice(0, 10) : "-",
      }))}
    />
  );
}
