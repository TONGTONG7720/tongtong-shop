import { Prisma, prisma, type Role, type User } from "@/lib/prisma";
import { resolveSkuSource } from "@/lib/supplier-sources";
import {
  computeTierPrices,
  parseAgentConfig,
  resolveVipProgress,
  type AgentBrandConfig,
  type ComputedTierPrices,
} from "@/lib/vip-tiers";
import { getSetting } from "@/server/settings";

export type AgentContextUser = Pick<
  User,
  "id" | "role" | "affCode" | "nickname" | "vipLevel" | "parentAgentId" | "agentConfig"
>;

export type ResolvedBrandInfo = AgentBrandConfig & {
  agentId: string;
  agentAffCode: string;
  agentVipLevel: number;
  agentRole: Role;
};

export interface StorefrontAgentContext {
  mode: "RETAIL" | "AGENT_SELF" | "AGENT_REFERRAL";
  buyerRole: Role | null;
  displayAgent: AgentContextUser | null;
  superAgent: AgentContextUser | null;
  brand: ResolvedBrandInfo | null;
}

export interface SkuTierSnapshot {
  mode: "RETAIL" | "AGENT_SELF" | "AGENT_REFERRAL";
  platformRetailPrice: number;
  upstreamCostFloor: number;
  platformSuperFloor: number;
  effectiveSuperFloor: number;
  subAgentPrice: number;
  superRetailPrice: number;
  subRetailPrice: number;
  finalUnitPrice: number;
  directAgentId: string | null;
  superAgentId: string | null;
  directAgentRole: Role | null;
  directAgentVipLevel: number;
  superAgentVipLevel: number;
}

export interface ResolvedSkuPricingResult {
  displayPrice: number;
  originalPrice: number | null;
  priceTag: string | null;
  tierPrices: ComputedTierPrices;
  snapshot: SkuTierSnapshot;
}

const AGENT_SELECT = {
  id: true,
  role: true,
  status: true,
  affCode: true,
  nickname: true,
  vipLevel: true,
  parentAgentId: true,
  agentConfig: true,
} as const;

function buildBrand(
  primary: AgentContextUser | null,
  fallbackSuper: AgentContextUser | null
): ResolvedBrandInfo | null {
  for (const candidate of [primary, fallbackSuper]) {
    if (!candidate) continue;
    const cfg = parseAgentConfig(candidate.agentConfig);
    if (cfg.brand.enabled && cfg.brand.shopName) {
      return {
        ...cfg.brand,
        agentId: candidate.id,
        agentAffCode: candidate.affCode,
        agentVipLevel: candidate.vipLevel,
        agentRole: candidate.role,
      };
    }
  }
  return null;
}

/**
 * Resolves pricing mode, agent hierarchy, and optional light white-label store identity
 * for the current storefront visitor or logged-in agent.
 */
export async function resolveStorefrontContext(params: {
  user?: Pick<User, "id" | "role" | "status" | "affCode" | "nickname" | "vipLevel" | "referrerId" | "parentAgentId" | "agentConfig"> | null;
  affCookieCode?: string | null;
}): Promise<StorefrontAgentContext> {
  const user = params.user ?? null;

  // Never override Admin/Staff session with agent wholesale pricing or branding
  if (user && (user.role === "ADMIN" || user.role === "STAFF")) {
    return {
      mode: "RETAIL",
      buyerRole: user.role,
      displayAgent: null,
      superAgent: null,
      brand: null,
    };
  }

  // Logged-in Agent / Super Agent always views their own agent tier wholesale pricing
  if (user && user.status === "ACTIVE" && (user.role === "SUPER_AGENT" || user.role === "AGENT")) {
    const selfAgent: AgentContextUser = {
      id: user.id,
      role: user.role,
      affCode: user.affCode,
      nickname: user.nickname,
      vipLevel: user.vipLevel,
      parentAgentId: user.parentAgentId,
      agentConfig: user.agentConfig,
    };
    let superAgent: AgentContextUser | null = user.role === "SUPER_AGENT" ? selfAgent : null;
    if (user.role === "AGENT" && user.parentAgentId) {
      const parent = await prisma.user.findUnique({
        where: { id: user.parentAgentId },
        select: AGENT_SELECT,
      });
      if (parent && parent.status === "ACTIVE" && parent.role === "SUPER_AGENT") {
        superAgent = parent;
      }
    }
    return {
      mode: "AGENT_SELF",
      buyerRole: user.role,
      displayAgent: selfAgent,
      superAgent,
      brand: buildBrand(selfAgent, superAgent),
    };
  }

  // Retail buyer or guest: check ?aff= cookie first, then user's bound referrerId
  let referralAgent: AgentContextUser | null = null;

  const cleanAff = params.affCookieCode?.trim().toUpperCase();
  if (cleanAff) {
    const byCode = await prisma.user.findUnique({
      where: { affCode: cleanAff },
      select: AGENT_SELECT,
    });
    if (
      byCode &&
      byCode.status === "ACTIVE" &&
      (byCode.role === "AGENT" || byCode.role === "SUPER_AGENT") &&
      byCode.id !== user?.id
    ) {
      referralAgent = byCode;
    }
  }

  if (!referralAgent && user?.referrerId && user.referrerId !== user.id) {
    const refUser = await prisma.user.findUnique({
      where: { id: user.referrerId },
      select: AGENT_SELECT,
    });
    if (
      refUser &&
      refUser.status === "ACTIVE" &&
      (refUser.role === "AGENT" || refUser.role === "SUPER_AGENT")
    ) {
      referralAgent = refUser;
    }
  }

  if (referralAgent) {
    let superAgent: AgentContextUser | null =
      referralAgent.role === "SUPER_AGENT" ? referralAgent : null;
    if (referralAgent.role === "AGENT" && referralAgent.parentAgentId) {
      const parent = await prisma.user.findUnique({
        where: { id: referralAgent.parentAgentId },
        select: AGENT_SELECT,
      });
      if (parent && parent.status === "ACTIVE" && parent.role === "SUPER_AGENT") {
        superAgent = parent;
      }
    }

    return {
      mode: "AGENT_REFERRAL",
      buyerRole: user?.role ?? null,
      displayAgent: referralAgent,
      superAgent,
      brand: buildBrand(referralAgent, superAgent),
    };
  }

  return {
    mode: "RETAIL",
    buyerRole: user?.role ?? null,
    displayAgent: null,
    superAgent: null,
    brand: null,
  };
}

export interface PricableSkuInput {
  id: string;
  price: Prisma.Decimal | number | string;
  originalPrice?: Prisma.Decimal | number | string | null;
  product: {
    supplierConfig?: unknown;
  };
}

/**
 * Resolves display prices and full multi-tier snapshots for a batch of SKUs in O(1) DB queries.
 */
export async function resolveBatchSkuPricing(
  skus: PricableSkuInput[],
  context: StorefrontAgentContext
): Promise<Map<string, ResolvedSkuPricingResult>> {
  const result = new Map<string, ResolvedSkuPricingResult>();
  if (skus.length === 0) return result;

  if (context.mode === "RETAIL" || !context.displayAgent) {
    for (const s of skus) {
      const baseRetail = Number(s.price);
      const origNum = s.originalPrice ? Number(s.originalPrice) : null;
      result.set(s.id, {
        displayPrice: baseRetail,
        originalPrice: origNum && origNum > baseRetail ? origNum : null,
        priceTag: null,
        tierPrices: {
          upstreamCostFloor: 0,
          platformSuperFloor: baseRetail,
          effectiveSuperFloor: baseRetail,
          subAgentPrice: baseRetail,
          superRetailPrice: baseRetail,
          subRetailPrice: baseRetail,
        },
        snapshot: {
          mode: "RETAIL",
          platformRetailPrice: baseRetail,
          upstreamCostFloor: 0,
          platformSuperFloor: baseRetail,
          effectiveSuperFloor: baseRetail,
          subAgentPrice: baseRetail,
          superRetailPrice: baseRetail,
          subRetailPrice: baseRetail,
          finalUnitPrice: baseRetail,
          directAgentId: null,
          superAgentId: null,
          directAgentRole: null,
          directAgentVipLevel: 1,
          superAgentVipLevel: 1,
        },
      });
    }
    return result;
  }

  const agentSystem = await getSetting("agentSystem");
  const skuIds = skus.map((s) => s.id);
  const agentKeys = new Set<string>(["PLATFORM"]);
  if (context.superAgent) agentKeys.add(context.superAgent.id);
  if (context.displayAgent) agentKeys.add(context.displayAgent.id);

  const overrides = await prisma.agentSkuPrice.findMany({
    where: {
      skuId: { in: skuIds },
      agentKey: { in: Array.from(agentKeys) },
    },
  });

  const overrideMap = new Map<string, (typeof overrides)[number]>();
  for (const row of overrides) {
    overrideMap.set(`${row.agentKey}:${row.skuId}`, row);
  }

  const superCfg = context.superAgent ? parseAgentConfig(context.superAgent.agentConfig) : undefined;
  const displayCfg = parseAgentConfig(context.displayAgent.agentConfig);
  const hasSuperParent =
    context.displayAgent.role === "SUPER_AGENT" || Boolean(context.superAgent);

  for (const s of skus) {
    const baseRetail = Number(s.price);
    const origNum = s.originalPrice ? Number(s.originalPrice) : null;
    const src = resolveSkuSource(s.product.supplierConfig, s.id);
    const parsedCost = src.costPrice ? Number(src.costPrice) : NaN;
    const upstreamCost = Number.isFinite(parsedCost) && parsedCost > 0 ? parsedCost : null;

    const platRow = overrideMap.get(`PLATFORM:${s.id}`);
    const superRow = context.superAgent ? overrideMap.get(`${context.superAgent.id}:${s.id}`) : undefined;
    const displayRow = overrideMap.get(`${context.displayAgent.id}:${s.id}`);

    const tierPrices = computeTierPrices({
      baseRetailPrice: baseRetail,
      upstreamCost,
      system: agentSystem,
      platformFloorOverride: platRow?.floorPrice ? Number(platRow.floorPrice) : null,
      superVipLevel: context.superAgent?.vipLevel ?? 1,
      superConfig: superCfg,
      superOverrideSubPrice: superRow?.subAgentPrice ? Number(superRow.subAgentPrice) : null,
      superOverrideRetailPrice: superRow?.retailPrice ? Number(superRow.retailPrice) : null,
      hasSuperParent,
      subVipLevel: context.displayAgent.role === "AGENT" ? context.displayAgent.vipLevel : 1,
      subConfig: context.displayAgent.role === "AGENT" ? displayCfg : undefined,
      subOverrideRetailPrice:
        context.displayAgent.role === "AGENT" && displayRow?.retailPrice
          ? Number(displayRow.retailPrice)
          : null,
    });

    let displayPrice = baseRetail;
    let priceTag: string | null = null;
    let directAgentId: string | null = null;
    const superAgentId = context.superAgent?.id ?? null;

    if (context.mode === "AGENT_SELF") {
      if (context.displayAgent.role === "SUPER_AGENT") {
        displayPrice = tierPrices.effectiveSuperFloor;
        priceTag = "超代拿货价";
      } else {
        displayPrice = tierPrices.subAgentPrice;
        priceTag = context.superAgent ? "子代拿货价" : "代理拿货价";
      }
    } else if (context.mode === "AGENT_REFERRAL") {
      directAgentId = context.displayAgent.id;
      displayPrice =
        context.displayAgent.role === "SUPER_AGENT"
          ? tierPrices.superRetailPrice
          : tierPrices.subRetailPrice;
    }

    const effectiveOriginal =
      displayPrice < baseRetail
        ? baseRetail
        : origNum && origNum > displayPrice
          ? origNum
          : null;

    result.set(s.id, {
      displayPrice,
      originalPrice: effectiveOriginal,
      priceTag,
      tierPrices,
      snapshot: {
        mode: context.mode,
        platformRetailPrice: baseRetail,
        upstreamCostFloor: tierPrices.upstreamCostFloor,
        platformSuperFloor: tierPrices.platformSuperFloor,
        effectiveSuperFloor: tierPrices.effectiveSuperFloor,
        subAgentPrice: tierPrices.subAgentPrice,
        superRetailPrice: tierPrices.superRetailPrice,
        subRetailPrice: tierPrices.subRetailPrice,
        finalUnitPrice: displayPrice,
        directAgentId,
        superAgentId,
        directAgentRole: context.displayAgent.role,
        directAgentVipLevel: context.displayAgent.vipLevel,
        superAgentVipLevel: context.superAgent?.vipLevel ?? 1,
      },
    });
  }

  return result;
}

/**
 * Recomputes an agent's cumulative qualifying sales volume and updates `vipLevel` (1–10).
 * Safe to invoke on both order completion and refund clawback inside or outside transactions.
 */
export async function recalculateAgentVipLevel(
  tx: Prisma.TransactionClient | typeof prisma,
  agentUserId: string | null | undefined,
  preloadedTiers?: ReturnType<typeof resolveVipProgress>["current"][]
): Promise<void> {
  if (!agentUserId) return;
  const user = await tx.user.findUnique({
    where: { id: agentUserId },
    select: { id: true, role: true },
  });
  if (!user || (user.role !== "AGENT" && user.role !== "SUPER_AGENT")) {
    return;
  }

  const tiers = preloadedTiers ?? (await getSetting("agentSystem")).vipTiers;
  const agg = await tx.order.aggregate({
    where: {
      status: { in: ["PAID", "PROCESSING", "COMPLETED"] },
      ...(user.role === "SUPER_AGENT"
        ? { OR: [{ userId: user.id }, { agentId: user.id }, { superAgentId: user.id }] }
        : { OR: [{ userId: user.id }, { agentId: user.id }] }),
    },
    _sum: { totalAmount: true },
  });

  const volume = Number(agg._sum.totalAmount ?? 0);
  const progress = resolveVipProgress(volume, tiers);

  await tx.user.update({
    where: { id: user.id },
    data: {
      totalSalesVolume: new Prisma.Decimal(volume.toFixed(2)),
      vipLevel: progress.current.level,
    },
  });
}
