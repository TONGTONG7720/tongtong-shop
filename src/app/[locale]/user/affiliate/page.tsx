import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { AffiliateClient } from "@/components/affiliate-client";

export const dynamic = "force-dynamic";

export default async function UserAffiliatePage() {
  const user = await requireUser();
  const affSettings = await getSetting("affiliate");

  const [referralCount, frozenAgg, paidWithdrawAgg, commissions, withdrawals] = await Promise.all([
    prisma.user.count({ where: { referrerId: user.id } }),
    prisma.commission.aggregate({
      where: { agentId: user.id, status: "FROZEN" },
      _sum: { amount: true },
    }),
    prisma.withdrawal.aggregate({
      where: { userId: user.id, status: "PAID" },
      _sum: { amount: true },
    }),
    prisma.commission.findMany({
      where: { agentId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { order: { select: { orderNo: true } } },
    }),
    prisma.withdrawal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const effectiveRate = Number(user.customCommissionRate ?? affSettings.defaultCommissionRate);

  return (
    <AffiliateClient
      affCode={user.affCode}
      appUrl={process.env.APP_URL ?? "http://localhost:3000"}
      effectiveRate={effectiveRate}
      freezeDays={affSettings.freezeDays}
      availableBalance={user.commissionBalance.toFixed(2)}
      frozenAmount={Number(frozenAgg._sum.amount ?? 0).toFixed(2)}
      withdrawnAmount={Number(paidWithdrawAgg._sum.amount ?? 0).toFixed(2)}
      referralCount={referralCount}
      minWithdrawAmount={affSettings.minWithdrawAmount}
      commissions={commissions.map((c) => ({
        id: c.id,
        orderNo: c.order.orderNo,
        rate: c.rate.toString(),
        amount: c.amount.toFixed(2),
        status: c.status,
        unfreezeAt: c.unfreezeAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
      }))}
      withdrawals={withdrawals.map((w) => ({
        id: w.id,
        amount: w.amount.toFixed(2),
        alipayAccount: w.alipayAccount,
        realName: w.realName,
        status: w.status,
        adminNote: w.adminNote,
        createdAt: w.createdAt.toISOString(),
      }))}
    />
  );
}
