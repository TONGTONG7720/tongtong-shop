import { Prisma, prisma, type User } from "@/lib/prisma";
import { getVipTierByLevel } from "@/lib/vip-tiers";
import { recalculateAgentVipLevel, type SkuTierSnapshot } from "@/server/agent-pricing";
import { getSetting, type AffiliateSettings, type AgentSystemSettings } from "@/server/settings";

export async function resolveAffiliateAgent(params: {
  buyerUserId?: string | null;
  buyerReferrerId?: string | null;
  affCookieCode?: string | null;
}): Promise<User | null> {
  if (params.buyerReferrerId) {
    if (params.buyerUserId && params.buyerReferrerId === params.buyerUserId) {
      return null;
    }
    const referrer = await prisma.user.findUnique({
      where: { id: params.buyerReferrerId },
    });
    if (referrer && referrer.status === "ACTIVE") {
      return referrer;
    }
  }

  if (params.affCookieCode) {
    const agent = await prisma.user.findUnique({
      where: { affCode: params.affCookieCode.trim().toUpperCase() },
    });
    if (agent && agent.status === "ACTIVE" && agent.id !== params.buyerUserId) {
      return agent;
    }
  }

  return null;
}

export function resolveCommissionRate(params: {
  agentCustomRate: Prisma.Decimal | null | undefined;
  productRate: Prisma.Decimal | null | undefined;
  defaultRate: number;
}): Prisma.Decimal {
  if (params.agentCustomRate !== null && params.agentCustomRate !== undefined) {
    return new Prisma.Decimal(params.agentCustomRate);
  }
  if (params.productRate !== null && params.productRate !== undefined) {
    return new Prisma.Decimal(params.productRate);
  }
  return new Prisma.Decimal(params.defaultRate.toFixed(4));
}

export function calculateCommissionAmount(
  totalAmount: Prisma.Decimal,
  rate: Prisma.Decimal
): Prisma.Decimal {
  return totalAmount.mul(rate).mul(100).floor().div(100);
}

function floorCents(num: number): number {
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num * 100 + 1e-6) / 100;
}

export async function createCommissionForCompletedOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  preloadedSettings?: AffiliateSettings,
  preloadedAgentSettings?: AgentSystemSettings
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, role: true, vipLevel: true } },
      agent: true,
      superAgent: true,
      sku: { include: { product: true } },
    },
  });

  if (!order) return;
  const currentOrder = order;

  const existing = await tx.commission.findMany({ where: { orderId: currentOrder.id } });
  const existingAgentIds = new Set(existing.map((c) => c.agentId));

  const [affSettings, agentSettings] = await Promise.all([
    preloadedSettings ? Promise.resolve(preloadedSettings) : getSetting("affiliate"),
    preloadedAgentSettings ? Promise.resolve(preloadedAgentSettings) : getSetting("agentSystem"),
  ]);

  const baseTime = currentOrder.completedAt ?? new Date();
  const totalNum = Number(currentOrder.totalAmount);
  const snap = (currentOrder.pricingBreakdown ?? null) as SkuTierSnapshot | null;

  async function recordCommission(params: {
    agentId: string;
    tier: "DIRECT" | "TEAM_SPREAD";
    amountNum: number;
    freezeDays: number;
    note: string;
  }) {
    if (existingAgentIds.has(params.agentId)) return;
    const roundedAmt = floorCents(params.amountNum);
    if (roundedAmt <= 0 || totalNum <= 0) return;

    const effRate = Math.min(0.9999, Math.max(0, roundedAmt / totalNum));
    const unfreezeAt = new Date(baseTime.getTime() + Math.max(0, params.freezeDays) * 24 * 60 * 60 * 1000);

    await tx.commission.create({
      data: {
        agentId: params.agentId,
        orderId: currentOrder.id,
        tier: params.tier,
        note: params.note,
        rate: new Prisma.Decimal(effRate.toFixed(4)),
        amount: new Prisma.Decimal(roundedAmt.toFixed(2)),
        status: "FROZEN",
        unfreezeAt,
      },
    });
    existingAgentIds.add(params.agentId);
  }

  const maxAllowedMargin =
    snap && snap.upstreamCostFloor > 0
      ? Math.max(0, totalNum - snap.upstreamCostFloor * order.quantity)
      : totalNum;

  if (order.orderPricingMode === "AGENT_SELF" && snap) {
    // Case A1: Sub-agent purchasing under a Super Agent -> Super Agent earns team spread + VIP bonus (capped safely above upstream cost)
    if (order.superAgentId && order.superAgent && order.superAgentId !== order.userId) {
      const superTier = getVipTierByLevel(order.superAgent.vipLevel, agentSettings.vipTiers);
      const rawSpread = (snap.subAgentPrice - snap.effectiveSuperFloor) * order.quantity;
      const vipBonus = floorCents((totalNum * superTier.commissionBonusPercent) / 100);
      const payout = Math.min(maxAllowedMargin, Math.max(0, rawSpread) + vipBonus);
      await recordCommission({
        agentId: order.superAgentId,
        tier: "TEAM_SPREAD",
        amountNum: payout,
        freezeDays: superTier.freezeDays,
        note: `子代理拿货差价分成 (VIP${superTier.level})`,
      });
    } else if (order.user && (order.user.role === "SUPER_AGENT" || order.user.role === "AGENT")) {
      // Case A2: Super Agent or standalone Agent self-purchase -> VIP tier rebate capped safely above upstream cost
      const selfTier = getVipTierByLevel(order.user.vipLevel, agentSettings.vipTiers);
      if (selfTier.commissionBonusPercent > 0) {
        const vipBonus = floorCents((totalNum * selfTier.commissionBonusPercent) / 100);
        const payout = Math.min(maxAllowedMargin, vipBonus);
        await recordCommission({
          agentId: order.user.id,
          tier: "DIRECT",
          amountNum: payout,
          freezeDays: selfTier.freezeDays,
          note: `代理拿货 VIP${selfTier.level} 返点`,
        });
      }
    }
  } else if (order.orderPricingMode === "AGENT_REFERRAL" && snap && order.agentId && order.agent) {
    // Prevent self-referral gaming
    if (!order.userId || order.userId !== order.agentId) {
      const directTier = getVipTierByLevel(order.agent.vipLevel, agentSettings.vipTiers);
      const isDirectSuper = order.agent.role === "SUPER_AGENT";
      const directFloorUnit = isDirectSuper ? snap.effectiveSuperFloor : snap.subAgentPrice;

      const directSpread = Math.max(0, totalNum - directFloorUnit * order.quantity);
      const directVipBonus = floorCents((totalNum * directTier.commissionBonusPercent) / 100);

      let superSpread = 0;
      let superFreezeDays = directTier.freezeDays;
      let superLevel = 1;
      const hasParentSuper = Boolean(order.superAgentId && order.superAgent && order.superAgentId !== order.agentId);

      if (hasParentSuper && order.superAgent) {
        const superTier = getVipTierByLevel(order.superAgent.vipLevel, agentSettings.vipTiers);
        superFreezeDays = superTier.freezeDays;
        superLevel = superTier.level;
        const maxAboveSuperFloor = Math.max(0, totalNum - snap.effectiveSuperFloor * order.quantity);
        const rawTeamSpread = Math.max(0, (snap.subAgentPrice - snap.effectiveSuperFloor) * order.quantity);
        const superVipBonus = floorCents((totalNum * superTier.commissionBonusPercent) / 100);
        superSpread = Math.min(
          Math.max(0, maxAllowedMargin - directSpread),
          Math.min(maxAboveSuperFloor, rawTeamSpread) + superVipBonus
        );
      }

      const cappedDirect = Math.min(
        Math.max(0, maxAllowedMargin - superSpread),
        directSpread + directVipBonus
      );

      await recordCommission({
        agentId: order.agentId,
        tier: "DIRECT",
        amountNum: cappedDirect,
        freezeDays: directTier.freezeDays,
        note: `推广直客成交差价及 VIP${directTier.level} 返点`,
      });

      if (hasParentSuper && order.superAgentId && order.superAgentId !== order.userId) {
        await recordCommission({
          agentId: order.superAgentId,
          tier: "TEAM_SPREAD",
          amountNum: superSpread,
          freezeDays: superFreezeDays,
          note: `子代直客成交超代团队差价 (VIP${superLevel})`,
        });
      }
    }
  } else if (existing.length === 0 && order.agentId && order.agent) {
    // Case C: Legacy standard affiliate percentage commission
    if (!order.userId || order.userId !== order.agentId) {
      const rate = resolveCommissionRate({
        agentCustomRate: order.agent.customCommissionRate,
        productRate: order.sku.product.commissionRate,
        defaultRate: affSettings.defaultCommissionRate,
      });
      const amount = calculateCommissionAmount(order.totalAmount, rate);
      if (amount.gt(0)) {
        const unfreezeAt = new Date(baseTime.getTime() + affSettings.freezeDays * 24 * 60 * 60 * 1000);
        await tx.commission.create({
          data: {
            agentId: order.agentId,
            orderId: order.id,
            tier: "DIRECT",
            rate,
            amount,
            status: "FROZEN",
            unfreezeAt,
          },
        });
      }
    }
  }

  // Recalculate VIP tier progress for every agent linked to this completed order
  const affectedAgents = new Set<string>();
  if (order.userId) affectedAgents.add(order.userId);
  if (order.agentId) affectedAgents.add(order.agentId);
  if (order.superAgentId) affectedAgents.add(order.superAgentId);
  for (const uid of affectedAgents) {
    await recalculateAgentVipLevel(tx, uid, agentSettings.vipTiers);
  }
}
