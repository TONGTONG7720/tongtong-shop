import { prisma, type OrderStatus, type Role, type User } from "@/lib/prisma";
import { parseAgentConfig, resolveVipProgress } from "@/lib/vip-tiers";
import { getSetting } from "@/server/settings";
import { resolveBatchSkuPricing, type AgentContextUser, type StorefrontAgentContext } from "@/server/agent-pricing";

export function maskBuyerEmail(email: string | null | undefined): string {
  if (!email) return "匿名买家";
  const parts = email.split("@");
  if (parts.length !== 2) return "***";
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] ?? "*"}***@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

function buildAgentOrderWhere(agent: Pick<User, "id" | "role">) {
  if (agent.role === "SUPER_AGENT") {
    return {
      OR: [{ userId: agent.id }, { agentId: agent.id }, { superAgentId: agent.id }],
    };
  }
  return {
    OR: [{ userId: agent.id }, { agentId: agent.id }],
  };
}

export async function getAgentOverviewData(agent: User) {
  const [system, affSettings] = await Promise.all([
    getSetting("agentSystem"),
    getSetting("affiliate"),
  ]);

  const progress = resolveVipProgress(Number(agent.totalSalesVolume), system.vipTiers);
  const customCfg = parseAgentConfig(agent.agentConfig);

  let parentSuper: {
    id: string;
    nickname: string | null;
    affCode: string;
    vipLevel: number;
  } | null = null;
  if (agent.role === "AGENT" && agent.parentAgentId) {
    parentSuper = await prisma.user.findUnique({
      where: { id: agent.parentAgentId },
      select: { id: true, nickname: true, affCode: true, vipLevel: true },
    });
  }

  const now = new Date();
  const since14d = new Date(now.getTime() - 13 * 86_400_000);
  since14d.setHours(0, 0, 0, 0);

  const qualifyingStatuses: OrderStatus[] = ["PAID", "PROCESSING", "COMPLETED"];
  const teamOrderWhere = buildAgentOrderWhere(agent);

  const [
    commGrouped,
    subAgentCount,
    totalOrdersCount,
    referralOrdersCount,
    selfOrdersCount,
    recentOrders14d,
    recentCommissions,
  ] = await Promise.all([
    prisma.commission.groupBy({
      by: ["status"],
      where: { agentId: agent.id },
      _sum: { amount: true },
      _count: { id: true },
    }),
    agent.role === "SUPER_AGENT"
      ? prisma.user.count({ where: { parentAgentId: agent.id } })
      : Promise.resolve(0),
    prisma.order.count({
      where: {
        ...teamOrderWhere,
        status: { in: qualifyingStatuses },
      },
    }),
    prisma.order.count({
      where: {
        status: { in: qualifyingStatuses },
        ...(agent.role === "SUPER_AGENT"
          ? {
              orderPricingMode: "AGENT_REFERRAL",
              OR: [{ agentId: agent.id }, { superAgentId: agent.id }],
            }
          : { orderPricingMode: "AGENT_REFERRAL", agentId: agent.id }),
      },
    }),
    prisma.order.count({
      where: {
        userId: agent.id,
        orderPricingMode: "AGENT_SELF",
        status: { in: qualifyingStatuses },
      },
    }),
    prisma.order.findMany({
      where: {
        ...teamOrderWhere,
        status: { in: qualifyingStatuses },
        createdAt: { gte: since14d },
      },
      select: {
        createdAt: true,
        totalAmount: true,
        commissions: {
          where: { agentId: agent.id },
          select: { amount: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.commission.findMany({
      where: { agentId: agent.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        order: {
          select: {
            orderNo: true,
            totalAmount: true,
            orderPricingMode: true,
            createdAt: true,
            productSnapshot: true,
          },
        },
      },
    }),
  ]);

  let frozenCommission = 0;
  let availableCommission = Number(agent.commissionBalance);
  let settledTotal = 0;
  for (const row of commGrouped) {
    const sum = Number(row._sum.amount ?? 0);
    if (row.status === "FROZEN") {
      frozenCommission += sum;
    } else if (row.status === "AVAILABLE") {
      settledTotal += sum;
    }
  }

  const dailyBuckets = new Map<string, { date: string; gmv: number; commission: number; orders: number }>();
  for (let i = 0; i < 14; i++) {
    const d = new Date(since14d.getTime() + i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    dailyBuckets.set(key, { date: key.slice(5), gmv: 0, commission: 0, orders: 0 });
  }
  for (const ord of recentOrders14d) {
    const key = ord.createdAt.toISOString().slice(0, 10);
    const bucket = dailyBuckets.get(key);
    if (bucket) {
      bucket.gmv = Math.round((bucket.gmv + Number(ord.totalAmount)) * 100) / 100;
      bucket.orders += 1;
      const myComm = ord.commissions.reduce((acc, c) => acc + Number(c.amount), 0);
      bucket.commission = Math.round((bucket.commission + myComm) * 100) / 100;
    }
  }

  const siteUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const affLink = siteUrl ? `${siteUrl}/?aff=${agent.affCode}` : `/?aff=${agent.affCode}`;
  const subInviteLink =
    agent.role === "SUPER_AGENT"
      ? siteUrl
        ? `${siteUrl}/register?agentInvite=${agent.affCode}`
        : `/register?agentInvite=${agent.affCode}`
      : null;

  return {
    agent: {
      id: agent.id,
      email: agent.email,
      nickname: agent.nickname,
      role: agent.role,
      affCode: agent.affCode,
      vipLevel: progress.current.level,
      totalSalesVolume: Number(agent.totalSalesVolume),
      commissionBalance: availableCommission,
      createdAt: agent.createdAt.toISOString(),
    },
    parentSuper,
    vipProgress: progress,
    vipTiers: system.vipTiers,
    brandEnabled: customCfg.brand.enabled,
    shopName: customCfg.brand.shopName,
    links: {
      affLink,
      subInviteLink,
    },
    metrics: {
      availableCommission,
      frozenCommission: Math.round(frozenCommission * 100) / 100,
      settledTotal: Math.round(settledTotal * 100) / 100,
      totalSalesVolume: progress.volume,
      subAgentCount,
      totalOrdersCount,
      referralOrdersCount,
      selfOrdersCount,
      minWithdrawAmount: affSettings.minWithdrawAmount,
      baseFreezeDays: affSettings.freezeDays,
    },
    chart14d: Array.from(dailyBuckets.values()),
    recentCommissions: recentCommissions.map((c) => {
      const snap = (c.order.productSnapshot as { productName?: string; skuName?: string } | null) ?? {};
      return {
        id: c.id,
        orderNo: c.order.orderNo,
        productName: snap.productName ?? "AI 会员商品",
        skuName: snap.skuName ?? "-",
        orderPricingMode: c.order.orderPricingMode,
        orderAmount: Number(c.order.totalAmount),
        amount: Number(c.amount),
        rate: Number(c.rate),
        tier: c.tier,
        status: c.status,
        note: c.note,
        createdAt: c.createdAt.toISOString(),
      };
    }),
  };
}

export async function getAgentPricingCatalog(agent: User) {
  const customCfg = parseAgentConfig(agent.agentConfig);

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

  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      brand: true,
      deliveryType: true,
      supplierConfig: true, // NEVER returned to client; used only inside server-side pricing resolution
      category: { select: { id: true, name: true } },
      skus: {
        where: { status: "ACTIVE" },
        orderBy: [{ sort: "asc" }, { price: "asc" }],
        select: {
          id: true,
          name: true,
          price: true,
          originalPrice: true,
          durationDays: true,
        },
      },
    },
  });

  const pricable = products.flatMap((p) =>
    p.skus.map((s) => ({
      id: s.id,
      price: s.price,
      originalPrice: s.originalPrice,
      product: { supplierConfig: p.supplierConfig },
    }))
  );

  const [priceMap, agentOverrides] = await Promise.all([
    resolveBatchSkuPricing(pricable, context),
    prisma.agentSkuPrice.findMany({
      where: { agentKey: agent.id },
    }),
  ]);

  const overrideBySku = new Map(agentOverrides.map((o) => [o.skuId, o]));

  const items = products
    .filter((p) => p.skus.length > 0)
    .map((p) => ({
      productId: p.id,
      productName: p.name,
      slug: p.slug,
      brand: p.brand,
      deliveryType: p.deliveryType,
      categoryName: p.category.name,
      skus: p.skus.map((s) => {
        const res = priceMap.get(s.id);
        const override = overrideBySku.get(s.id);
        const platformRetailPrice = Number(s.price);
        const tp = res?.tierPrices;
        const myPurchasePrice =
          agent.role === "SUPER_AGENT"
            ? (tp?.effectiveSuperFloor ?? platformRetailPrice)
            : (tp?.subAgentPrice ?? platformRetailPrice);

        return {
          skuId: s.id,
          skuName: s.name,
          durationDays: s.durationDays,
          platformRetailPrice,
          myPurchasePrice,
          subAgentPrice: tp?.subAgentPrice ?? platformRetailPrice,
          superRetailPrice: tp?.superRetailPrice ?? platformRetailPrice,
          subRetailPrice: tp?.subRetailPrice ?? platformRetailPrice,
          savedSubAgentPrice: override?.subAgentPrice ? Number(override.subAgentPrice) : null,
          savedRetailPrice: override?.retailPrice ? Number(override.retailPrice) : null,
        };
      }),
    }));

  return {
    role: agent.role,
    hasSuperParent: Boolean(superAgentRow && agent.role === "AGENT"),
    rules: {
      subMarkupMode: customCfg.subMarkupMode,
      subMarkupValue: customCfg.subMarkupValue,
      retailMarkupMode: customCfg.retailMarkupMode,
      retailMarkupValue: customCfg.retailMarkupValue,
    },
    products: items,
  };
}

export async function getAgentSubAgentsData(superAgent: User) {
  const [subAgents, system] = await Promise.all([
    prisma.user.findMany({
      where: { parentAgentId: superAgent.id },
      orderBy: [{ totalSalesVolume: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        status: true,
        affCode: true,
        vipLevel: true,
        totalSalesVolume: true,
        createdAt: true,
      },
    }),
    getSetting("agentSystem"),
  ]);

  const subIds = subAgents.map((s) => s.id);
  const orderAgg =
    subIds.length > 0
      ? await prisma.order.groupBy({
          by: ["agentId"],
          where: {
            agentId: { in: subIds },
            status: { in: ["PAID", "PROCESSING", "COMPLETED"] },
          },
          _count: { id: true },
          _sum: { totalAmount: true },
        })
      : [];

  const spreadAgg =
    subIds.length > 0
      ? await prisma.commission.findMany({
          where: {
            agentId: superAgent.id,
            tier: "TEAM_SPREAD",
            order: {
              OR: [{ agentId: { in: subIds } }, { userId: { in: subIds } }],
            },
          },
          select: {
            amount: true,
            order: { select: { agentId: true, userId: true } },
          },
        })
      : [];

  const orderMap = new Map(
    orderAgg.map((r) => [
      r.agentId ?? "",
      { count: r._count.id, volume: Number(r._sum.totalAmount ?? 0) },
    ])
  );
  const spreadMap = new Map<string, number>();
  for (const row of spreadAgg) {
    const subId = row.order.agentId && subIds.includes(row.order.agentId)
      ? row.order.agentId
      : row.order.userId ?? "";
    if (!subId) continue;
    spreadMap.set(subId, Math.round(((spreadMap.get(subId) ?? 0) + Number(row.amount)) * 100) / 100);
  }

  const tierMap = new Map(system.vipTiers.map((t) => [t.level, t.name]));
  const siteUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const inviteUrl = siteUrl
    ? `${siteUrl}/register?agentInvite=${superAgent.affCode}`
    : `/register?agentInvite=${superAgent.affCode}`;

  return {
    inviteCode: superAgent.affCode,
    inviteUrl,
    subAgents: subAgents.map((s) => {
      const ord = orderMap.get(s.id) ?? { count: 0, volume: 0 };
      return {
        id: s.id,
        email: s.email,
        nickname: s.nickname,
        status: s.status,
        affCode: s.affCode,
        vipLevel: s.vipLevel,
        vipTitle: tierMap.get(s.vipLevel) ?? "新星代理",
        totalSalesVolume: Number(s.totalSalesVolume),
        referralOrders: ord.count,
        referralVolume: ord.volume,
        teamSpreadEarned: spreadMap.get(s.id) ?? 0,
        createdAt: s.createdAt.toISOString(),
      };
    }),
  };
}

export async function getAgentOrdersData(
  agent: User,
  params?: { scope?: string; page?: number; pageSize?: number }
) {
  const scope = params?.scope || "all";
  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.min(50, Math.max(10, params?.pageSize ?? 20));

  let where: Record<string, unknown> = buildAgentOrderWhere(agent);
  if (scope === "self") {
    where = { userId: agent.id, orderPricingMode: "AGENT_SELF" };
  } else if (scope === "referral") {
    where = { agentId: agent.id, orderPricingMode: "AGENT_REFERRAL" };
  } else if (scope === "team" && agent.role === "SUPER_AGENT") {
    where = {
      superAgentId: agent.id,
      OR: [{ agentId: null }, { agentId: { not: agent.id } }],
      NOT: { userId: agent.id },
    };
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderNo: true,
        userId: true,
        guestEmail: true,
        quantity: true,
        totalAmount: true,
        status: true,
        orderPricingMode: true,
        productSnapshot: true,
        createdAt: true,
        paidAt: true,
        user: { select: { email: true, nickname: true, role: true } },
        commissions: {
          where: { agentId: agent.id },
          select: { id: true, amount: true, tier: true, status: true, note: true },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    total,
    page,
    pageSize,
    orders: orders.map((o) => {
      const snap = (o.productSnapshot as { productName?: string; skuName?: string } | null) ?? {};
      const myComm = o.commissions[0] ?? null;
      return {
        id: o.id,
        orderNo: o.orderNo,
        productName: snap.productName ?? "AI 会员商品",
        skuName: snap.skuName ?? "-",
        quantity: o.quantity,
        totalAmount: Number(o.totalAmount),
        status: o.status,
        orderPricingMode: o.orderPricingMode,
        isOwnSelfOrder: o.userId === agent.id && o.orderPricingMode === "AGENT_SELF",
        buyerDisplay:
          o.userId === agent.id
            ? "本人自购"
            : o.user?.nickname
              ? `${o.user.nickname} (${maskBuyerEmail(o.user.email)})`
              : maskBuyerEmail(o.guestEmail),
        myCommission: myComm
          ? {
              amount: Number(myComm.amount),
              tier: myComm.tier,
              status: myComm.status,
              note: myComm.note,
            }
          : null,
        createdAt: o.createdAt.toISOString(),
        paidAt: o.paidAt ? o.paidAt.toISOString() : null,
      };
    }),
  };
}

export async function getAgentWithdrawalsData(agent: User) {
  const [withdrawals, aff] = await Promise.all([
    prisma.withdrawal.findMany({
      where: { userId: agent.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        amount: true,
        alipayAccount: true,
        realName: true,
        status: true,
        adminNote: true,
        processedAt: true,
        createdAt: true,
      },
    }),
    getSetting("affiliate"),
  ]);

  return {
    commissionBalance: Number(agent.commissionBalance),
    minWithdrawAmount: aff.minWithdrawAmount,
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      amount: Number(w.amount),
      alipayAccount: w.alipayAccount,
      realName: w.realName,
      status: w.status,
      adminNote: w.adminNote,
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
      createdAt: w.createdAt.toISOString(),
    })),
  };
}
