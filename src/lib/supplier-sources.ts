/**
 * Utilities for storing and resolving upstream shop URLs inside `Product.supplierConfig`.
 * Kept strictly for admin/staff backend workflows; never expose to public storefront props.
 */

export type UpstreamStockStatus = "in_stock" | "out_of_stock" | "preorder" | "unknown";

export interface PricingSettings {
  autoMarkupEnabled: boolean;
  markupPercent: number;
  autoSyncEnabled: boolean;
  syncIntervalHours: number;
  maxChangePercent: number;
  updateSupplierLinks: boolean;
  lastSyncAt: string;
  lastSyncSummary: string;
  stockMonitorEnabled: boolean;
  stockCheckIntervalMinutes: number;
  autoSyncSkuStock: boolean;
  lastStockCheckAt: string;
  lastStockSummary: string;
}

export interface SkuSourceLink {
  url: string;
  shopName?: string;
  costPrice?: string;
  subVariant?: string;
  note?: string;
  locked?: boolean;
  lastSyncedAt?: string;
  stockStatus?: UpstreamStockStatus;
  stockCount?: number | null;
  stockCheckedAt?: string;
  stockSource?: "direct" | "aiprice";
}

export interface ProductSourceMeta {
  compareUrl?: string;
  defaultSourceUrl?: string;
  defaultShopName?: string;
  skuSources?: Record<string, SkuSourceLink>;
}

export interface ResolvedSkuSource {
  url?: string;
  shopName?: string;
  costPrice?: string;
  subVariant?: string;
  note?: string;
  compareUrl?: string;
  locked?: boolean;
  lastSyncedAt?: string;
  stockStatus?: UpstreamStockStatus;
  stockCount?: number | null;
  stockCheckedAt?: string;
  stockSource?: "direct" | "aiprice";
  isExactSku: boolean;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimOptionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Validates that a candidate URL uses HTTP or HTTPS before storing or rendering hrefs.
 */
export function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return undefined;
  return trimmed;
}

const VALID_STOCK_STATUSES = new Set<UpstreamStockStatus>([
  "in_stock",
  "out_of_stock",
  "preorder",
  "unknown",
]);

function sanitizeSkuSourceLink(raw: unknown): SkuSourceLink | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const url = sanitizeHttpUrl(raw.url);
  if (!url) return undefined;

  const shopName = trimOptionalText(raw.shopName);
  const costPrice = trimOptionalText(raw.costPrice);
  const subVariant = trimOptionalText(raw.subVariant);
  const note = trimOptionalText(raw.note);
  const locked = raw.locked === true;
  const lastSyncedAt = trimOptionalText(raw.lastSyncedAt);

  const stockStatus =
    typeof raw.stockStatus === "string" &&
    VALID_STOCK_STATUSES.has(raw.stockStatus as UpstreamStockStatus)
      ? (raw.stockStatus as UpstreamStockStatus)
      : undefined;

  let stockCount: number | null | undefined;
  if (raw.stockCount === null) {
    stockCount = null;
  } else if (
    typeof raw.stockCount === "number" &&
    Number.isFinite(raw.stockCount) &&
    raw.stockCount >= 0
  ) {
    stockCount = Math.floor(raw.stockCount);
  }

  const stockCheckedAt = trimOptionalText(raw.stockCheckedAt);
  const stockSource =
    raw.stockSource === "direct" || raw.stockSource === "aiprice"
      ? raw.stockSource
      : undefined;

  return {
    url,
    ...(shopName ? { shopName } : {}),
    ...(costPrice ? { costPrice } : {}),
    ...(subVariant ? { subVariant } : {}),
    ...(note ? { note } : {}),
    ...(locked ? { locked: true } : {}),
    ...(lastSyncedAt ? { lastSyncedAt } : {}),
    ...(stockStatus ? { stockStatus } : {}),
    ...(stockCount !== undefined ? { stockCount } : {}),
    ...(stockCheckedAt ? { stockCheckedAt } : {}),
    ...(stockSource ? { stockSource } : {}),
  };
}

/**
 * Computes effective storefront stock count for MANUAL SKUs synced with upstream monitoring.
 */
export function computeEffectiveManualSkuStock(
  source: Pick<SkuSourceLink, "stockStatus" | "stockCount"> | undefined,
  autoSyncSkuStock: boolean
): number | null {
  if (!autoSyncSkuStock || !source?.stockStatus) return null;
  if (source.stockStatus === "out_of_stock") return 0;
  if (source.stockStatus === "in_stock") {
    return typeof source.stockCount === "number" && source.stockCount > 0
      ? source.stockCount
      : null;
  }
  return null;
}

/**
 * Formats upstream SKU stock status and last-checked metadata for admin badges.
 */
export function formatSkuStockBadge(
  source:
    | Pick<SkuSourceLink, "stockStatus" | "stockCount" | "stockCheckedAt" | "stockSource">
    | undefined,
  autoSyncSkuStock?: boolean
): {
  status: UpstreamStockStatus;
  tone: "green" | "red" | "amber" | "zinc";
  label: string;
  shortLabel: string;
  checkedTitle: string;
} {
  const status: UpstreamStockStatus = source?.stockStatus ?? "unknown";
  const hasQty = typeof source?.stockCount === "number" && source.stockCount >= 0;
  const checkedTitle = source?.stockCheckedAt
    ? `最近巡检: ${new Date(source.stockCheckedAt).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour12: false,
      })}${
        source.stockSource === "aiprice"
          ? " · 比价库同步"
          : source.stockSource === "direct"
            ? " · 店铺直连"
            : ""
      }`
    : "尚未执行货源库存巡检";

  if (status === "in_stock") {
    return {
      status,
      tone: "green",
      label: hasQty ? `店铺有货 · 余 ${source?.stockCount}` : "店铺有货",
      shortLabel: hasQty ? `有货 · 余${source?.stockCount}` : "有货",
      checkedTitle,
    };
  }
  if (status === "out_of_stock") {
    return {
      status,
      tone: "red",
      label: autoSyncSkuStock ? "店铺缺货 · 前台已禁拍" : "店铺缺货",
      shortLabel: "店铺缺货",
      checkedTitle,
    };
  }
  if (status === "preorder") {
    return {
      status,
      tone: "amber",
      label: "0库存 · 可预订",
      shortLabel: "可预订",
      checkedTitle,
    };
  }
  return {
    status: "unknown",
    tone: "zinc",
    label: "待巡检",
    shortLabel: "待巡检",
    checkedTitle,
  };
}

/**
 * Computes marked-up price in integer cents using ceiling rounding so margin never falls short.
 */
export function calcMarkedUpPriceCents(costCents: number, markupPercent: number): number {
  const safeCost = Number.isFinite(costCents) && costCents > 0 ? Math.round(costCents) : 0;
  if (safeCost === 0) return 0;
  const safePct =
    Number.isFinite(markupPercent) && markupPercent >= 0 ? Math.min(markupPercent, 500) : 0;
  const multiplierBps = Math.round((100 + safePct) * 100);
  return Math.floor((safeCost * multiplierBps + 9999) / 10000);
}

/**
 * Formats a marked-up price string ("XX.XX") from a candidate cost value, or "" if invalid.
 */
export function calcMarkedUpPrice(
  costPrice: number | string,
  markupPercent: number
): string {
  const raw = typeof costPrice === "number" ? String(costPrice) : costPrice.trim();
  if (!raw) return "";
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return "";
  const cents = calcMarkedUpPriceCents(Math.round(num * 100), markupPercent);
  return (cents / 100).toFixed(2);
}

/**
 * Updates inline CNY/¥ price figures inside product copy strictly for matching old SKU cents.
 */
export function replaceInlinePrices(
  text: string | null | undefined,
  priceMapCents: Map<number, number>
): string | null {
  if (text == null) return null;
  return text.replace(/(¥|￥|CNY\s*)(\d+(?:\.\d+)?)/gi, (match, prefix, numStr) => {
    const oldCents = Math.round(Number(numStr) * 100);
    const newCents = priceMapCents.get(oldCents);
    if (newCents === undefined) return match;
    const formatted =
      !numStr.includes(".") && newCents % 100 === 0
        ? String(newCents / 100)
        : (newCents / 100).toFixed(2);
    return `${prefix}${formatted}`;
  });
}

/**
 * Safely parses supplier link metadata from arbitrary `Product.supplierConfig` JSON.
 */
export function extractProductSourceMeta(supplierConfig: unknown): ProductSourceMeta {
  if (!isPlainRecord(supplierConfig)) return {};

  const compareUrl = sanitizeHttpUrl(supplierConfig.compareUrl);
  const defaultSourceUrl = sanitizeHttpUrl(supplierConfig.defaultSourceUrl);
  const defaultShopName = trimOptionalText(supplierConfig.defaultShopName);

  let skuSources: Record<string, SkuSourceLink> | undefined;
  if (isPlainRecord(supplierConfig.skuSources)) {
    const cleaned: Record<string, SkuSourceLink> = {};
    for (const [skuId, rawEntry] of Object.entries(supplierConfig.skuSources)) {
      const entry = sanitizeSkuSourceLink(rawEntry);
      if (entry) cleaned[skuId] = entry;
    }
    if (Object.keys(cleaned).length > 0) {
      skuSources = cleaned;
    }
  }

  return {
    ...(compareUrl ? { compareUrl } : {}),
    ...(defaultSourceUrl ? { defaultSourceUrl } : {}),
    ...(defaultShopName ? { defaultShopName } : {}),
    ...(skuSources ? { skuSources } : {}),
  };
}

/**
 * Resolves the best supplier URL for a given SKU, preferring exact SKU link then product default.
 */
export function resolveSkuSource(
  supplierConfig: unknown,
  skuId?: string | null
): ResolvedSkuSource {
  const meta = extractProductSourceMeta(supplierConfig);
  const exact = skuId ? meta.skuSources?.[skuId] : undefined;

  if (exact) {
    return {
      url: exact.url,
      shopName: exact.shopName ?? meta.defaultShopName,
      costPrice: exact.costPrice,
      subVariant: exact.subVariant,
      note: exact.note,
      compareUrl: meta.compareUrl,
      locked: exact.locked === true,
      lastSyncedAt: exact.lastSyncedAt,
      ...(exact.stockStatus ? { stockStatus: exact.stockStatus } : {}),
      ...(exact.stockCount !== undefined ? { stockCount: exact.stockCount } : {}),
      ...(exact.stockCheckedAt ? { stockCheckedAt: exact.stockCheckedAt } : {}),
      ...(exact.stockSource ? { stockSource: exact.stockSource } : {}),
      isExactSku: true,
    };
  }

  return {
    ...(meta.defaultSourceUrl ? { url: meta.defaultSourceUrl } : {}),
    ...(meta.defaultShopName ? { shopName: meta.defaultShopName } : {}),
    ...(meta.compareUrl ? { compareUrl: meta.compareUrl } : {}),
    isExactSku: false,
  };
}

/**
 * Merges product-level supplier metadata into `existingConfig` without dropping unrelated keys or `skuSources`.
 */
export function mergeProductSourceMeta(
  existingConfig: unknown,
  patch: Partial<ProductSourceMeta>
): Record<string, unknown> {
  const next: Record<string, unknown> = isPlainRecord(existingConfig)
    ? { ...existingConfig }
    : {};

  if ("compareUrl" in patch) {
    const clean = sanitizeHttpUrl(patch.compareUrl);
    if (clean) next.compareUrl = clean;
    else delete next.compareUrl;
  }

  if ("defaultSourceUrl" in patch) {
    const clean = sanitizeHttpUrl(patch.defaultSourceUrl);
    if (clean) next.defaultSourceUrl = clean;
    else delete next.defaultSourceUrl;
  }

  if ("defaultShopName" in patch) {
    const clean = trimOptionalText(patch.defaultShopName);
    if (clean) next.defaultShopName = clean;
    else delete next.defaultShopName;
  }

  if ("skuSources" in patch) {
    const current = extractProductSourceMeta(next).skuSources ?? {};
    const merged: Record<string, SkuSourceLink> = { ...current };
    if (patch.skuSources) {
      for (const [skuId, rawEntry] of Object.entries(patch.skuSources)) {
        const clean = sanitizeSkuSourceLink(rawEntry);
        if (clean) merged[skuId] = clean;
        else delete merged[skuId];
      }
    }
    if (Object.keys(merged).length > 0) next.skuSources = merged;
    else delete next.skuSources;
  }

  return next;
}

/**
 * Sets or removes a single SKU's supplier source entry while preserving all other config fields.
 */
export function upsertSkuSourceInConfig(
  existingConfig: unknown,
  skuId: string,
  entry: SkuSourceLink | null
): Record<string, unknown> {
  const next: Record<string, unknown> = isPlainRecord(existingConfig)
    ? { ...existingConfig }
    : {};
  const existingSources = extractProductSourceMeta(existingConfig).skuSources ?? {};
  const nextSources: Record<string, SkuSourceLink> = { ...existingSources };

  const clean = entry ? sanitizeSkuSourceLink(entry) : undefined;
  if (clean) {
    const existing = existingSources[skuId];
    const sameTarget =
      existing &&
      existing.url === clean.url &&
      (existing.subVariant ?? undefined) === (clean.subVariant ?? undefined);
    if (sameTarget && entry?.stockStatus === undefined) {
      nextSources[skuId] = {
        ...clean,
        ...(existing.stockStatus ? { stockStatus: existing.stockStatus } : {}),
        ...(existing.stockCount !== undefined ? { stockCount: existing.stockCount } : {}),
        ...(existing.stockCheckedAt ? { stockCheckedAt: existing.stockCheckedAt } : {}),
        ...(existing.stockSource ? { stockSource: existing.stockSource } : {}),
      };
    } else {
      nextSources[skuId] = clean;
    }
  } else {
    delete nextSources[skuId];
  }

  if (Object.keys(nextSources).length > 0) {
    next.skuSources = nextSources;
  } else {
    delete next.skuSources;
  }

  return next;
}
