import { Prisma, prisma } from "@/lib/prisma";
import {
  resolveBatchSkuPricing,
  resolveStorefrontContext,
  type SkuTierSnapshot,
} from "@/server/agent-pricing";

export class PricingError extends Error {
  code: string;
  constructor(message: string, code = "PRICING_ERROR") {
    super(message);
    this.code = code;
  }
}

export interface PricingResult {
  unitPrice: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  couponId: string | null;
  pricingMode: "RETAIL" | "AGENT_SELF" | "AGENT_REFERRAL";
  pricingBreakdown: SkuTierSnapshot | null;
  directAgentId: string | null;
  superAgentId: string | null;
}

export async function calculateOrderPricing(params: {
  skuId: string;
  quantity: number;
  couponCode?: string | null;
  userId?: string | null;
  guestEmail?: string | null;
  affCookieCode?: string | null;
}): Promise<PricingResult> {
  if (!Number.isInteger(params.quantity) || params.quantity <= 0) {
    throw new PricingError("购买数量无效", "INVALID_QTY");
  }

  const sku = await prisma.sku.findUnique({
    where: { id: params.skuId },
    include: { product: true },
  });

  if (!sku || sku.status !== "ACTIVE" || sku.product.status !== "ACTIVE") {
    throw new PricingError("商品或规格已下架", "SKU_UNAVAILABLE");
  }

  if (params.quantity < sku.minQty || params.quantity > sku.maxQty) {
    throw new PricingError(
      `购买数量需在 ${sku.minQty} 到 ${sku.maxQty} 之间`,
      "QTY_OUT_OF_RANGE"
    );
  }

  const buyerUser = params.userId
    ? await prisma.user.findUnique({
        where: { id: params.userId },
        select: {
          id: true,
          role: true,
          status: true,
          affCode: true,
          nickname: true,
          vipLevel: true,
          referrerId: true,
          parentAgentId: true,
          agentConfig: true,
        },
      })
    : null;

  const storeCtx = await resolveStorefrontContext({
    user: buyerUser,
    affCookieCode: params.affCookieCode,
  });
  const tierMap = await resolveBatchSkuPricing([sku], storeCtx);
  const resolvedTier = tierMap.get(sku.id);
  const resolvedUnitNum = resolvedTier?.displayPrice ?? Number(sku.price);

  const unitPrice = new Prisma.Decimal(resolvedUnitNum.toFixed(2));
  const subtotal = unitPrice.mul(params.quantity);
  let discountAmount = new Prisma.Decimal(0);
  let couponId: string | null = null;

  const rawCode = params.couponCode?.trim();
  if (rawCode && storeCtx.mode === "AGENT_SELF") {
    throw new PricingError(
      "代理拿货价已享渠道底价，不支持叠加平台优惠券",
      "COUPON_NOT_ALLOWED_FOR_AGENT"
    );
  }
  if (rawCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: rawCode.toUpperCase() },
    });
    if (!coupon || coupon.status !== "ACTIVE") {
      throw new PricingError("优惠券不存在或已停用", "COUPON_INVALID");
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) {
      throw new PricingError("优惠券尚未开始", "COUPON_NOT_STARTED");
    }
    if (coupon.endsAt && coupon.endsAt < now) {
      throw new PricingError("优惠券已过期", "COUPON_EXPIRED");
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new PricingError("优惠券已领完", "COUPON_EXHAUSTED");
    }
    if (subtotal.lt(coupon.minAmount)) {
      throw new PricingError(
        `订单满 ¥${coupon.minAmount.toString()} 才可使用此优惠券`,
        "COUPON_MIN_AMOUNT"
      );
    }

    if (Array.isArray(coupon.productIds) && coupon.productIds.length > 0) {
      const allowedIds = coupon.productIds.map(String);
      if (!allowedIds.includes(sku.productId)) {
        throw new PricingError("该优惠券不适用于当前商品", "COUPON_PRODUCT_MISMATCH");
      }
    }

    if (coupon.perUserLimit > 0) {
      const identityFilter = params.userId
        ? { userId: params.userId }
        : params.guestEmail
          ? { guestEmail: params.guestEmail.trim().toLowerCase() }
          : null;

      if (identityFilter) {
        const usedByUser = await prisma.order.count({
          where: {
            couponId: coupon.id,
            ...identityFilter,
            status: { in: ["PENDING", "PAID", "PROCESSING", "COMPLETED"] },
          },
        });
        if (usedByUser >= coupon.perUserLimit) {
          throw new PricingError("您已达到该优惠券的使用次数上限", "COUPON_USER_LIMIT");
        }
      }
    }

    if (coupon.type === "PERCENT") {
      // value represents discount percent e.g. 10 means 10% off
      discountAmount = subtotal.mul(coupon.value).div(100).mul(100).floor().div(100);
    } else {
      discountAmount = new Prisma.Decimal(coupon.value);
    }

    if (discountAmount.gte(subtotal)) {
      discountAmount = subtotal.sub(new Prisma.Decimal("0.01"));
    }
    if (discountAmount.lt(0)) {
      discountAmount = new Prisma.Decimal(0);
    }
    couponId = coupon.id;
  }

  let totalAmount = subtotal.sub(discountAmount);
  if (totalAmount.lt(new Prisma.Decimal("0.01"))) {
    totalAmount = new Prisma.Decimal("0.01");
  }

  return {
    unitPrice,
    subtotal,
    discountAmount,
    totalAmount,
    couponId,
    pricingMode: storeCtx.mode,
    pricingBreakdown: resolvedTier?.snapshot ?? null,
    directAgentId: resolvedTier?.snapshot.directAgentId ?? null,
    superAgentId: resolvedTier?.snapshot.superAgentId ?? null,
  };
}
