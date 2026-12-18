export interface VipTierConfig {
  level: number;
  name: string;
  minVolume: number;
  floorDiscountPercent: number;
  commissionBonusPercent: number;
  freezeDays: number;
  badgeStyle:
    | "bronze"
    | "copper"
    | "silver"
    | "emerald"
    | "aurora"
    | "amethyst"
    | "flame"
    | "nebula"
    | "diamond"
    | "obsidian_gold";
}

export interface AgentSystemSettings {
  superAgentFloorMode: "cost_markup" | "retail_discount";
  superAgentFloorValue: number;
  standaloneAgentMarkupPercent: number;
  vipTiers: VipTierConfig[];
}

export interface AgentBrandConfig {
  enabled: boolean;
  shopName: string;
  shopNameEn: string;
  announcement: string;
  wechatId: string;
  qrCodeUrl: string;
  serviceHours: string;
  footerNote: string;
}

export interface AgentCustomConfig {
  customFloorDiscountPercent: number;
  subMarkupMode: "percent" | "fixed";
  subMarkupValue: number;
  retailMarkupMode: "percent" | "fixed";
  retailMarkupValue: number;
  brand: AgentBrandConfig;
}

export interface VipProgressResult {
  volume: number;
  current: VipTierConfig;
  next: VipTierConfig | null;
  progressPercent: number;
  remainingToNext: number;
}

export const DEFAULT_VIP_TIERS: VipTierConfig[] = [
  { level: 1, name: "新星代理", minVolume: 0, floorDiscountPercent: 0, commissionBonusPercent: 0, freezeDays: 7, badgeStyle: "bronze" },
  { level: 2, name: "青铜代理", minVolume: 1000, floorDiscountPercent: 0.2, commissionBonusPercent: 0.3, freezeDays: 7, badgeStyle: "copper" },
  { level: 3, name: "白银代理", minVolume: 3000, floorDiscountPercent: 0.4, commissionBonusPercent: 0.5, freezeDays: 6, badgeStyle: "silver" },
  { level: 4, name: "翡翠代理", minVolume: 8000, floorDiscountPercent: 0.6, commissionBonusPercent: 0.8, freezeDays: 6, badgeStyle: "emerald" },
  { level: 5, name: "极光代理", minVolume: 20000, floorDiscountPercent: 0.8, commissionBonusPercent: 1.0, freezeDays: 5, badgeStyle: "aurora" },
  { level: 6, name: "紫晶代理", minVolume: 50000, floorDiscountPercent: 1.0, commissionBonusPercent: 1.3, freezeDays: 5, badgeStyle: "amethyst" },
  { level: 7, name: "烈焰代理", minVolume: 100000, floorDiscountPercent: 1.3, commissionBonusPercent: 1.6, freezeDays: 4, badgeStyle: "flame" },
  { level: 8, name: "星云代理", minVolume: 200000, floorDiscountPercent: 1.6, commissionBonusPercent: 2.0, freezeDays: 3, badgeStyle: "nebula" },
  { level: 9, name: "钻石代理", minVolume: 350000, floorDiscountPercent: 2.0, commissionBonusPercent: 2.5, freezeDays: 2, badgeStyle: "diamond" },
  { level: 10, name: "黑金至尊", minVolume: 500000, floorDiscountPercent: 2.5, commissionBonusPercent: 3.0, freezeDays: 1, badgeStyle: "obsidian_gold" },
];

export const DEFAULT_AGENT_SYSTEM_SETTINGS: AgentSystemSettings = {
  superAgentFloorMode: "cost_markup",
  superAgentFloorValue: 2,
  standaloneAgentMarkupPercent: 3,
  vipTiers: DEFAULT_VIP_TIERS,
};

export const DEFAULT_AGENT_BRAND: AgentBrandConfig = {
  enabled: false,
  shopName: "",
  shopNameEn: "",
  announcement: "",
  wechatId: "",
  qrCodeUrl: "",
  serviceHours: "每日 09:00 - 24:00 实时响应",
  footerNote: "",
};

export const DEFAULT_AGENT_CUSTOM_CONFIG: AgentCustomConfig = {
  customFloorDiscountPercent: 0,
  subMarkupMode: "percent",
  subMarkupValue: 2,
  retailMarkupMode: "percent",
  retailMarkupValue: 0,
  brand: DEFAULT_AGENT_BRAND,
};

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function ceilCents(n: number): number {
  return Math.ceil(n * 100 - 1e-9) / 100;
}

function applyMarkup(base: number, mode: "percent" | "fixed", val: number): number {
  const safeVal = Math.max(0, Number.isFinite(val) ? val : 0);
  if (safeVal <= 0) return round2(base);
  if (mode === "fixed") {
    return round2(base + safeVal);
  }
  return ceilCents(base * (1 + safeVal / 100));
}

export function normalizeVipTiers(raw?: unknown): VipTierConfig[] {
  const source = Array.isArray(raw) ? raw : [];
  const byLevel = new Map<number, Record<string, unknown>>();
  for (const row of source) {
    if (row && typeof row === "object") {
      const lv = Math.floor(Number((row as Record<string, unknown>).level));
      if (lv >= 1 && lv <= 10) byLevel.set(lv, row as Record<string, unknown>);
    }
  }
  let prevMin = 0;
  return DEFAULT_VIP_TIERS.map((def) => {
    const row = byLevel.get(def.level);
    const minVolume =
      def.level === 1
        ? 0
        : Math.max(prevMin, Math.round(clampNum(row?.minVolume, 0, 100_000_000, def.minVolume)));
    prevMin = minVolume;
    return {
      level: def.level,
      name: typeof row?.name === "string" && row.name.trim() ? row.name.trim().slice(0, 24) : def.name,
      minVolume,
      floorDiscountPercent: clampNum(row?.floorDiscountPercent, 0, 20, def.floorDiscountPercent),
      commissionBonusPercent: clampNum(row?.commissionBonusPercent, 0, 20, def.commissionBonusPercent),
      freezeDays: Math.floor(clampNum(row?.freezeDays, 0, 30, def.freezeDays)),
      badgeStyle: def.badgeStyle,
    };
  });
}

export function resolveVipProgress(volumeRaw: number, tiersInput?: VipTierConfig[]): VipProgressResult {
  const tiers = normalizeVipTiers(tiersInput);
  const volume = Math.max(0, Number.isFinite(volumeRaw) ? volumeRaw : 0);
  let currentIdx = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (volume >= tiers[i].minVolume) {
      currentIdx = i;
    }
  }
  const current = tiers[currentIdx];
  const next = currentIdx < tiers.length - 1 ? tiers[currentIdx + 1] : null;
  if (!next) {
    return { volume, current, next: null, progressPercent: 100, remainingToNext: 0 };
  }
  const span = Math.max(1, next.minVolume - current.minVolume);
  const pct = Math.min(99.9, Math.max(0, ((volume - current.minVolume) / span) * 100));
  return {
    volume,
    current,
    next,
    progressPercent: Math.round(pct * 10) / 10,
    remainingToNext: Math.max(0, round2(next.minVolume - volume)),
  };
}

export function getVipTierByLevel(level: number, tiersInput?: VipTierConfig[]): VipTierConfig {
  const tiers = normalizeVipTiers(tiersInput);
  const clamped = Math.min(10, Math.max(1, Math.floor(level || 1)));
  return tiers[clamped - 1] ?? tiers[0];
}

export function parseAgentConfig(raw: unknown): AgentCustomConfig {
  const rec = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const bRec =
    rec.brand && typeof rec.brand === "object" && !Array.isArray(rec.brand)
      ? (rec.brand as Record<string, unknown>)
      : {};
  const safeQr = typeof bRec.qrCodeUrl === "string" ? bRec.qrCodeUrl.trim().slice(0, 500) : "";
  const validQr =
    safeQr.startsWith("/uploads/") ||
    safeQr.startsWith("/api/assets/qr/") ||
    /^https:\/\//i.test(safeQr) ||
    /^http:\/\//i.test(safeQr)
      ? safeQr
      : "";

  return {
    customFloorDiscountPercent: clampNum(rec.customFloorDiscountPercent, 0, 20, 0),
    subMarkupMode: rec.subMarkupMode === "fixed" ? "fixed" : "percent",
    subMarkupValue: clampNum(rec.subMarkupValue, 0, 5000, DEFAULT_AGENT_CUSTOM_CONFIG.subMarkupValue),
    retailMarkupMode: rec.retailMarkupMode === "fixed" ? "fixed" : "percent",
    retailMarkupValue: clampNum(rec.retailMarkupValue, 0, 5000, DEFAULT_AGENT_CUSTOM_CONFIG.retailMarkupValue),
    brand: {
      enabled: Boolean(bRec.enabled) && typeof bRec.shopName === "string" && bRec.shopName.trim().length > 0,
      shopName: typeof bRec.shopName === "string" ? bRec.shopName.trim().slice(0, 48) : "",
      shopNameEn: typeof bRec.shopNameEn === "string" ? bRec.shopNameEn.trim().slice(0, 64) : "",
      announcement: typeof bRec.announcement === "string" ? bRec.announcement.trim().slice(0, 160) : "",
      wechatId: typeof bRec.wechatId === "string" ? bRec.wechatId.trim().slice(0, 64) : "",
      qrCodeUrl: validQr,
      serviceHours:
        typeof bRec.serviceHours === "string" && bRec.serviceHours.trim()
          ? bRec.serviceHours.trim().slice(0, 80)
          : DEFAULT_AGENT_BRAND.serviceHours,
      footerNote: typeof bRec.footerNote === "string" ? bRec.footerNote.trim().slice(0, 160) : "",
    },
  };
}

export interface ComputeTierPricesInput {
  baseRetailPrice: number;
  upstreamCost: number | null;
  system: AgentSystemSettings;
  platformFloorOverride?: number | null;
  superVipLevel?: number;
  superConfig?: AgentCustomConfig;
  superOverrideSubPrice?: number | null;
  superOverrideRetailPrice?: number | null;
  hasSuperParent?: boolean;
  subVipLevel?: number;
  subConfig?: AgentCustomConfig;
  subOverrideRetailPrice?: number | null;
}

export interface ComputedTierPrices {
  upstreamCostFloor: number;
  platformSuperFloor: number;
  effectiveSuperFloor: number;
  subAgentPrice: number;
  superRetailPrice: number;
  subRetailPrice: number;
}

/**
 * Computes the complete multi-tier pricing chain with hard lower bounds:
 * `upstreamCostFloor <= effectiveSuperFloor <= subAgentPrice <= retailPrice`.
 */
export function computeTierPrices(input: ComputeTierPricesInput): ComputedTierPrices {
  const baseRetail = Math.max(0.01, round2(input.baseRetailPrice));
  const rawCost = input.upstreamCost !== null && Number.isFinite(input.upstreamCost) && input.upstreamCost > 0
    ? round2(input.upstreamCost)
    : 0;
  const minSafe = Math.max(0.01, rawCost);

  let platformSuperFloor: number;
  if (
    input.platformFloorOverride !== undefined &&
    input.platformFloorOverride !== null &&
    Number.isFinite(input.platformFloorOverride) &&
    input.platformFloorOverride > 0
  ) {
    platformSuperFloor = Math.max(minSafe, round2(input.platformFloorOverride));
  } else if (input.system.superAgentFloorMode === "cost_markup" && rawCost > 0) {
    const rawCalc = ceilCents(rawCost * (1 + clampNum(input.system.superAgentFloorValue, 0, 200, 2) / 100));
    platformSuperFloor = Math.max(minSafe, Math.min(rawCalc, Math.max(baseRetail, minSafe)));
  } else {
    const discountPct = clampNum(input.system.superAgentFloorValue, 0, 50, 3);
    platformSuperFloor = Math.max(minSafe, round2(ceilCents(baseRetail * (1 - discountPct / 100))));
  }

  const superCfg = input.superConfig ?? DEFAULT_AGENT_CUSTOM_CONFIG;
  const superTier = getVipTierByLevel(input.superVipLevel ?? 1, input.system.vipTiers);
  const superDiscountPct = clampNum(
    superTier.floorDiscountPercent + superCfg.customFloorDiscountPercent,
    0,
    30,
    0
  );
  const effectiveSuperFloor = Math.max(
    minSafe,
    ceilCents(platformSuperFloor * (1 - superDiscountPct / 100))
  );

  let subAgentPrice: number;
  if (input.hasSuperParent !== false) {
    if (
      input.superOverrideSubPrice !== undefined &&
      input.superOverrideSubPrice !== null &&
      Number.isFinite(input.superOverrideSubPrice) &&
      input.superOverrideSubPrice > 0
    ) {
      subAgentPrice = Math.max(effectiveSuperFloor, round2(input.superOverrideSubPrice));
    } else {
      subAgentPrice = Math.max(
        effectiveSuperFloor,
        applyMarkup(effectiveSuperFloor, superCfg.subMarkupMode, superCfg.subMarkupValue)
      );
    }
  } else {
    // Standalone normal agent under platform directly
    const standaloneBase = applyMarkup(
      platformSuperFloor,
      "percent",
      clampNum(input.system.standaloneAgentMarkupPercent, 0, 200, 3)
    );
    const subCfg = input.subConfig ?? DEFAULT_AGENT_CUSTOM_CONFIG;
    const subTier = getVipTierByLevel(input.subVipLevel ?? 1, input.system.vipTiers);
    const subDiscPct = clampNum(subTier.floorDiscountPercent + subCfg.customFloorDiscountPercent, 0, 30, 0);
    subAgentPrice = Math.max(
      minSafe,
      platformSuperFloor,
      ceilCents(standaloneBase * (1 - subDiscPct / 100))
    );
  }

  let superRetailPrice: number;
  if (
    input.superOverrideRetailPrice !== undefined &&
    input.superOverrideRetailPrice !== null &&
    Number.isFinite(input.superOverrideRetailPrice) &&
    input.superOverrideRetailPrice > 0
  ) {
    superRetailPrice = Math.max(subAgentPrice, round2(input.superOverrideRetailPrice));
  } else if (superCfg.retailMarkupValue > 0) {
    superRetailPrice = Math.max(
      subAgentPrice,
      applyMarkup(effectiveSuperFloor, superCfg.retailMarkupMode, superCfg.retailMarkupValue)
    );
  } else {
    superRetailPrice = Math.max(subAgentPrice, baseRetail);
  }

  const subCfg = input.subConfig ?? DEFAULT_AGENT_CUSTOM_CONFIG;
  let subRetailPrice: number;
  if (
    input.subOverrideRetailPrice !== undefined &&
    input.subOverrideRetailPrice !== null &&
    Number.isFinite(input.subOverrideRetailPrice) &&
    input.subOverrideRetailPrice > 0
  ) {
    subRetailPrice = Math.max(subAgentPrice, round2(input.subOverrideRetailPrice));
  } else if (subCfg.retailMarkupValue > 0) {
    subRetailPrice = Math.max(
      subAgentPrice,
      applyMarkup(subAgentPrice, subCfg.retailMarkupMode, subCfg.retailMarkupValue)
    );
  } else {
    subRetailPrice = Math.max(subAgentPrice, input.hasSuperParent !== false ? superRetailPrice : baseRetail);
  }

  return {
    upstreamCostFloor: rawCost,
    platformSuperFloor,
    effectiveSuperFloor,
    subAgentPrice,
    superRetailPrice,
    subRetailPrice,
  };
}
