import { Prisma, prisma, type User } from "@/lib/prisma";
import { getSetting, type AffiliateSettings } from "@/server/settings";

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

export async function createCommissionForCompletedOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  preloadedSettings?: AffiliateSettings
): Promise<void> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      agent: true,
      sku: { include: { product: true } },
    },
  });

  if (!order || !order.agentId || !order.agent) return;
  if (order.userId && order.userId === order.agentId) return;

  const existing = await tx.commission.findUnique({ where: { orderId: order.id } });
  if (existing) return;

  const affSettings = preloadedSettings ?? (await getSetting("affiliate"));
  const rate = resolveCommissionRate({
    agentCustomRate: order.agent.customCommissionRate,
    productRate: order.sku.product.commissionRate,
    defaultRate: affSettings.defaultCommissionRate,
  });

  const amount = calculateCommissionAmount(order.totalAmount, rate);
  if (amount.lte(0)) return;

  const baseTime = order.completedAt ?? new Date();
  const unfreezeAt = new Date(baseTime.getTime() + affSettings.freezeDays * 24 * 60 * 60 * 1000);

  await tx.commission.create({
    data: {
      agentId: order.agentId,
      orderId: order.id,
      rate,
      amount,
      status: "FROZEN",
      unfreezeAt,
    },
  });
}
