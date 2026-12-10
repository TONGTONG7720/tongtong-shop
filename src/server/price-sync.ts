import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import {
  calcMarkedUpPrice,
  extractProductSourceMeta,
  replaceInlinePrices,
  sanitizeHttpUrl,
  type ProductSourceMeta,
} from "@/lib/supplier-sources";
import { getSetting, setSetting } from "@/server/settings";

export interface AipriceOffer {
  shopName: string;
  title: string;
  priceCents: number;
  url: string;
  deliveryMode?: "成品号" | "代充" | "卡密" | "车位";
  warrantyDays: number;
  inStock: boolean;
}

export interface AipriceHomeOffer {
  comparePath: string;
  shopName: string;
  title: string;
  priceCents: number;
  url: string;
  inStock: boolean;
}

export interface RecalcResult {
  markupPercent: number;
  scannedSkus: number;
  updatedSkus: number;
  updatedProducts: number;
  skippedLocked: number;
  skippedNoCost: number;
}

export interface PriceSyncResult {
  ran: boolean;
  reason?: string;
  triggeredBy: string;
  markupPercent: number;
  fetchedHome: boolean;
  fetchedCategories: number;
  failedCategories: number;
  matchedSkus: number;
  updatedPrices: number;
  updatedLinks: number;
  updatedProducts: number;
  skippedLocked: number;
  skippedAnomaly: number;
  lastSyncAt: string;
  summary: string;
}

const SYNC_LOCK_KEY = "ai_shop:pricing:sync_lock";
const SYNC_LOCK_TTL_SEC = 180;
export const FETCH_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
};

export function decodeHtml(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, " ");
}

export function stripTags(html: string): string {
  return decodeHtml(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeComparePath(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl, "https://aiprice.club");
    if (!u.hostname.endsWith("aiprice.club")) return null;
    return `${u.pathname}${u.search}`;
  } catch {
    return null;
  }
}

function detectWarrantyDays(text: string): number {
  if (/质保(?:30|31)天|质保全程|质保一个月|质保满月|30天订阅|质保订阅/.test(text)) {
    return 30;
  }
  if (/质保29天/.test(text)) return 29;
  if (/质保28天|质保≥28/.test(text)) return 28;
  if (/质保7天|质保一周/.test(text)) return 7;
  if (/质保(?:1天|24小时|24h)/i.test(text)) return 1;
  return 0;
}

/**
 * Parses `https://aiprice.club/` SSR table rows (`<tr data-px-row ...>`) into normalized best-offer map.
 */
export function parseAipriceHomeOffers(html: string): Map<string, AipriceHomeOffer> {
  const result = new Map<string, AipriceHomeOffer>();
  const rowMatches = html.matchAll(/<tr\b[^>]*data-px-row[^>]*>([\s\S]*?)<\/tr>/gi);

  for (const m of rowMatches) {
    const rowHtml = m[1];
    const prodHref = rowHtml.match(/<a\b[^>]*class="px-product"[^>]*href="([^"]+)"/i)?.[1];
    const comparePath = prodHref ? normalizeComparePath(decodeHtml(prodHref)) : null;
    if (!comparePath) continue;

    const inStock = /<span\b[^>]*class="px-badge px-ok"[^>]*>\s*有货\s*<\/span>/i.test(rowHtml);
    const priceMatch = rowHtml.match(/<span\b[^>]*class="px-price"[^>]*>\s*¥([\d.]+)/i)?.[1];
    const priceCents = priceMatch ? Math.round(Number(priceMatch) * 100) : 0;

    const bestAnchor = rowHtml.match(/<a\b[^>]*class="px-best"[^>]*>([\s\S]*?)<\/a>/i);
    const bestHrefRaw = rowHtml.match(/<a\b[^>]*class="px-best"[^>]*href="([^"]+)"/i)?.[1];
    const url = bestHrefRaw ? sanitizeHttpUrl(decodeHtml(bestHrefRaw)) : undefined;
    if (!url || !inStock || !Number.isFinite(priceCents) || priceCents <= 1) continue;

    const inner = bestAnchor?.[1] ?? "";
    const shopName = stripTags(inner.match(/<b>([\s\S]*?)<\/b>/i)?.[1] ?? "") || "货源店铺";
    const title =
      stripTags(inner.match(/<small>([\s\S]*?)<\/small>/i)?.[1] ?? "") ||
      decodeHtml(rowHtml.match(/<a\b[^>]*class="px-best"[^>]*title="([^"]+)"/i)?.[1] ?? "");

    if (/非充值非成品号|Apex Legends/i.test(title)) continue;

    result.set(comparePath, {
      comparePath,
      shopName,
      title,
      priceCents,
      url,
      inStock,
    });
  }

  return result;
}

/**
 * Parses `https://aiprice.club/market/category/<slug>` parent & `cx-sub` rows into structured offers.
 */
export function parseAipriceCategoryOffers(html: string): AipriceOffer[] {
  const offers: AipriceOffer[] = [];
  const rows = html.matchAll(/<tr(\b[^>]*)>([\s\S]*?)<\/tr>/gi);
  let currentShopName = "";

  for (const m of rows) {
    const attrs = m[1] ?? "";
    const body = m[2] ?? "";
    const isSub = /class="[^"]*cx-sub[^"]*"/i.test(attrs);

    const shopMatch = body.match(/<a\b[^>]*class="cx-shop-name"[^>]*>([\s\S]*?)<\/a>/i)?.[1];
    if (shopMatch) {
      currentShopName = stripTags(shopMatch);
    } else if (!isSub) {
      currentShopName = "";
    }

    const inStock = /class="[^"]*cx-status\s+cx-ok[^"]*"/i.test(body);
    if (!inStock) continue;

    const buyHrefRaw = body.match(/<a\b[^>]*class="cx-buy[^"]*"[^>]*href="([^"]+)"/i)?.[1];
    const url = buyHrefRaw ? sanitizeHttpUrl(decodeHtml(buyHrefRaw)) : undefined;
    if (!url) continue;

    const priceHtml = body.match(/<td\b[^>]*class="cx-price"[^>]*>([\s\S]*?)<\/td>/i)?.[1] ?? "";
    const priceNumStr = stripTags(priceHtml).match(/¥\s*([\d.]+)/)?.[1];
    const priceCents = priceNumStr ? Math.round(Number(priceNumStr) * 100) : 0;
    if (!Number.isFinite(priceCents) || priceCents <= 1) continue;

    const nameBlock = body.match(/<span\b[^>]*class="cx-name"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "";
    const terms = Array.from(nameBlock.matchAll(/<em\b[^>]*>([\s\S]*?)<\/em>/gi)).map((t) =>
      stripTags(t[1])
    );
    const title = stripTags(nameBlock);
    if (/非充值非成品号|Apex Legends/i.test(title)) continue;

    let deliveryMode: AipriceOffer["deliveryMode"];
    for (const term of terms) {
      if (term === "成品号" || term === "代充" || term === "卡密" || term === "车位") {
        deliveryMode = term;
        break;
      }
    }

    const warrantyDays = detectWarrantyDays(`${terms.join(" ")} ${title}`);

    offers.push({
      shopName: currentShopName || "货源店铺",
      title,
      priceCents,
      url,
      deliveryMode,
      warrantyDays,
      inStock,
    });
  }

  return offers;
}

interface SkuMatchSpec {
  deliveryMode?: "成品号" | "代充" | "卡密" | "车位";
  requiresFullMonth: boolean;
  requiresAntigravity: boolean;
  forbidsAntigravity: boolean;
  requiresIos: boolean;
  requiresTeam: boolean;
  requiresOldAccount: boolean;
}

function inferSkuSpec(skuName: string, note?: string): SkuMatchSpec {
  const hint = `${skuName} ${note ?? ""}`;
  let deliveryMode: SkuMatchSpec["deliveryMode"];
  if (/(?:车位|家庭组|拼车|席位)/.test(hint) && !/母号/.test(hint)) {
    deliveryMode = "车位";
  } else if (/(?:代充|直充|代开|代付)/.test(hint)) {
    deliveryMode = "代充";
  } else if (/(?:卡密|CDK|兑换码)/i.test(hint)) {
    deliveryMode = "卡密";
  } else if (/(?:成品号|独享号|普号|母号|体验号|账号)/.test(hint)) {
    deliveryMode = "成品号";
  }

  return {
    deliveryMode,
    requiresFullMonth: /(?:质保(?:30|29|28|≥28|满月|全程)|一个月|30天订阅|29天订阅)/.test(hint),
    requiresAntigravity:
      /(?:反重力|\bRT\b)/i.test(hint) && !/(?:不含反重力|反重力不可用)/.test(hint),
    forbidsAntigravity: /(?:不含反重力|反重力不可用)/.test(hint),
    requiresIos: /\biOS\b/i.test(hint),
    requiresTeam: /\bTeam\b/i.test(hint),
    requiresOldAccount: /(?:60天|老号)/.test(hint),
  };
}

function selectBestCategoryOffer(
  offers: AipriceOffer[],
  spec: SkuMatchSpec,
  oldCostCents: number,
  maxChangePercent: number
): { selected?: AipriceOffer; hadCandidates: boolean } {
  let pool = offers.slice();

  if (spec.deliveryMode) {
    let byMode = pool.filter((o) => o.deliveryMode === spec.deliveryMode);
    if (byMode.length === 0 && (spec.deliveryMode === "卡密" || spec.deliveryMode === "代充")) {
      byMode = pool.filter((o) => o.deliveryMode === "代充" || o.deliveryMode === "卡密");
    }
    pool = byMode;
  }

  if (spec.requiresFullMonth) {
    pool = pool.filter((o) => o.warrantyDays >= 28);
  }

  if (spec.forbidsAntigravity) {
    const narrowed = pool.filter((o) => /不含反重力|反重力不可用/.test(o.title));
    if (narrowed.length > 0) pool = narrowed;
  } else if (spec.requiresAntigravity) {
    const narrowed = pool.filter((o) => /反重力|\bRT\b/i.test(o.title));
    if (narrowed.length > 0) pool = narrowed;
  }

  if (spec.requiresIos) {
    const narrowed = pool.filter((o) => /ios|苹果/i.test(o.title));
    if (narrowed.length > 0) pool = narrowed;
  }
  if (spec.requiresTeam) {
    const narrowed = pool.filter((o) => /team/i.test(o.title));
    if (narrowed.length > 0) pool = narrowed;
  }
  if (spec.requiresOldAccount) {
    const narrowed = pool.filter((o) => /60|老号|ios/i.test(o.title));
    if (narrowed.length > 0) pool = narrowed;
  }

  if (pool.length === 0) {
    return { hadCandidates: false };
  }

  pool.sort((a, b) => a.priceCents - b.priceCents);
  const maxRatio = maxChangePercent / 100;

  for (const offer of pool) {
    if (
      oldCostCents === 0 ||
      Math.abs(offer.priceCents - oldCostCents) / oldCostCents <= maxRatio
    ) {
      return { selected: offer, hadCandidates: true };
    }
  }

  return { hadCandidates: true };
}

export async function fetchAipriceHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: FETCH_HEADERS,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  delayMs: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  async function workerLoop() {
    while (idx < items.length) {
      const currentIdx = idx++;
      results[currentIdx] = await fn(items[currentIdx]);
      if (delayMs > 0 && idx < items.length) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => workerLoop())
  );
  return results;
}

/**
 * Recalculates selling prices for all active unlocked SKUs that have an explicit `costPrice`.
 */
export async function recalculateAllPricesFromCost(opts?: {
  markupPercent?: number;
}): Promise<RecalcResult> {
  const pricing = await getSetting("pricing");
  const effectiveMarkup =
    opts?.markupPercent !== undefined ? opts.markupPercent : pricing.markupPercent;

  const products = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    include: {
      skus: {
        where: { status: "ACTIVE" },
        orderBy: [{ sort: "asc" }, { price: "asc" }],
      },
    },
  });

  let scannedSkus = 0;
  let updatedSkus = 0;
  let updatedProducts = 0;
  let skippedLocked = 0;
  let skippedNoCost = 0;

  const skuUpdates: Array<{ id: string; price: string; originalPrice?: string }> = [];
  const productCopyUpdates: Array<{
    id: string;
    description: string;
    descriptionEn: string;
    tutorial: string | null;
  }> = [];

  for (const p of products) {
    const meta = extractProductSourceMeta(p.supplierConfig);
    const priceMapCents = new Map<number, number>();

    for (const s of p.skus) {
      scannedSkus++;
      const src = meta.skuSources?.[s.id];
      if (src?.locked) {
        skippedLocked++;
        continue;
      }
      if (!src?.costPrice) {
        skippedNoCost++;
        continue;
      }

      const newPrice = calcMarkedUpPrice(src.costPrice, effectiveMarkup);
      if (!newPrice) {
        skippedNoCost++;
        continue;
      }

      const oldPriceCents = Math.round(Number(s.price) * 100);
      const newPriceCents = Math.round(Number(newPrice) * 100);
      if (oldPriceCents === newPriceCents) continue;

      priceMapCents.set(oldPriceCents, newPriceCents);
      updatedSkus++;

      const origCents = s.originalPrice ? Math.round(Number(s.originalPrice) * 100) : null;
      const bumpedOrig =
        origCents !== null && origCents <= newPriceCents
          ? calcMarkedUpPrice(newPrice, 15)
          : undefined;

      skuUpdates.push({
        id: s.id,
        price: newPrice,
        ...(bumpedOrig ? { originalPrice: bumpedOrig } : {}),
      });
    }

    if (priceMapCents.size > 0) {
      updatedProducts++;
      productCopyUpdates.push({
        id: p.id,
        description: replaceInlinePrices(p.description, priceMapCents) ?? p.description,
        descriptionEn: replaceInlinePrices(p.descriptionEn, priceMapCents) ?? p.descriptionEn,
        tutorial: replaceInlinePrices(p.tutorial, priceMapCents),
      });
    }
  }

  if (skuUpdates.length > 0 || productCopyUpdates.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const u of skuUpdates) {
        await tx.sku.update({
          where: { id: u.id },
          data: {
            price: u.price,
            ...(u.originalPrice ? { originalPrice: u.originalPrice } : {}),
          },
        });
      }
      for (const pu of productCopyUpdates) {
        await tx.product.update({
          where: { id: pu.id },
          data: {
            description: pu.description,
            descriptionEn: pu.descriptionEn,
            tutorial: pu.tutorial,
          },
        });
      }
    });
  }

  const nowIso = new Date().toISOString();
  await setSetting("pricing", {
    markupPercent: effectiveMarkup,
    lastSyncAt: pricing.lastSyncAt || nowIso,
    lastSyncSummary: `重算全站 +${effectiveMarkup}% 完成：更新 ${updatedSkus} 个规格（${updatedProducts} 个商品），跳过锁定 ${skippedLocked} 个`,
  });

  return {
    markupPercent: effectiveMarkup,
    scannedSkus,
    updatedSkus,
    updatedProducts,
    skippedLocked,
    skippedNoCost,
  };
}

/**
 * Fetches latest in-stock offers from aiprice.club and updates SKU costs, selling prices (+markup%),
 * inline product copy prices, and supplier shop links with ±maxChangePercent anomaly guard.
 */
export async function syncPricesFromAiprice(opts?: {
  force?: boolean;
  triggeredBy?: string;
}): Promise<PriceSyncResult> {
  const force = opts?.force === true;
  const triggeredBy = opts?.triggeredBy ?? "worker";
  const pricing = await getSetting("pricing");

  if (!force) {
    if (!pricing.autoSyncEnabled) {
      return {
        ran: false,
        reason: "DISABLED",
        triggeredBy,
        markupPercent: pricing.markupPercent,
        fetchedHome: false,
        fetchedCategories: 0,
        failedCategories: 0,
        matchedSkus: 0,
        updatedPrices: 0,
        updatedLinks: 0,
        updatedProducts: 0,
        skippedLocked: 0,
        skippedAnomaly: 0,
        lastSyncAt: pricing.lastSyncAt,
        summary: pricing.lastSyncSummary,
      };
    }
    const lastMs = pricing.lastSyncAt ? Date.parse(pricing.lastSyncAt) : 0;
    const intervalMs = Math.max(1, pricing.syncIntervalHours) * 3600 * 1000;
    if (lastMs > 0 && Date.now() - lastMs < intervalMs) {
      return {
        ran: false,
        reason: "INTERVAL_NOT_DUE",
        triggeredBy,
        markupPercent: pricing.markupPercent,
        fetchedHome: false,
        fetchedCategories: 0,
        failedCategories: 0,
        matchedSkus: 0,
        updatedPrices: 0,
        updatedLinks: 0,
        updatedProducts: 0,
        skippedLocked: 0,
        skippedAnomaly: 0,
        lastSyncAt: pricing.lastSyncAt,
        summary: pricing.lastSyncSummary,
      };
    }
  }

  let acquired = false;
  try {
    const res = await redis.set(SYNC_LOCK_KEY, "1", "EX", SYNC_LOCK_TTL_SEC, "NX");
    acquired = res === "OK";
  } catch {
    acquired = true;
  }
  if (!acquired) {
    return {
      ran: false,
      reason: "LOCK_HELD",
      triggeredBy,
      markupPercent: pricing.markupPercent,
      fetchedHome: false,
      fetchedCategories: 0,
      failedCategories: 0,
      matchedSkus: 0,
      updatedPrices: 0,
      updatedLinks: 0,
      updatedProducts: 0,
      skippedLocked: 0,
      skippedAnomaly: 0,
      lastSyncAt: pricing.lastSyncAt,
      summary: pricing.lastSyncSummary,
    };
  }

  try {
    const products = await prisma.product.findMany({
      where: { status: "ACTIVE" },
      include: {
        skus: {
          where: { status: "ACTIVE" },
          orderBy: [{ sort: "asc" }, { price: "asc" }],
        },
      },
    });

    const categoryUrls = new Set<string>();
    for (const p of products) {
      const meta = extractProductSourceMeta(p.supplierConfig);
      if (meta.compareUrl) {
        const path = normalizeComparePath(meta.compareUrl);
        if (path && path.startsWith("/market/category/")) {
          categoryUrls.add(`https://aiprice.club${path}`);
        }
      }
    }

    const homeHtml = await fetchAipriceHtml("https://aiprice.club/");
    const homeOffers = homeHtml ? parseAipriceHomeOffers(homeHtml) : new Map<string, AipriceHomeOffer>();

    const categoryOfferMap = new Map<string, AipriceOffer[]>();
    let fetchedCategories = 0;
    let failedCategories = 0;

    await mapWithConcurrency(Array.from(categoryUrls), 2, 200, async (catUrl) => {
      const html = await fetchAipriceHtml(catUrl);
      const path = normalizeComparePath(catUrl);
      if (!html || !path) {
        failedCategories++;
        return;
      }
      const parsed = parseAipriceCategoryOffers(html);
      categoryOfferMap.set(path, parsed);
      fetchedCategories++;
    });

    const nowIso = new Date().toISOString();
    let matchedSkus = 0;
    let updatedPrices = 0;
    let updatedLinks = 0;
    let updatedProducts = 0;
    let skippedLocked = 0;
    let skippedAnomaly = 0;

    const skuUpdates: Array<{ id: string; price: string; originalPrice?: string }> = [];
    const productUpdates: Array<{
      id: string;
      description: string;
      descriptionEn: string;
      tutorial: string | null;
      supplierConfig: ProductSourceMeta;
    }> = [];

    for (const p of products) {
      const meta = extractProductSourceMeta(p.supplierConfig);
      const comparePath = meta.compareUrl ? normalizeComparePath(meta.compareUrl) : null;
      if (!comparePath) continue;

      const catOffers = comparePath.startsWith("/market/category/")
        ? categoryOfferMap.get(comparePath)
        : undefined;
      const homeOffer = homeOffers.get(comparePath);

      const nextMeta: ProductSourceMeta = {
        ...meta,
        skuSources: meta.skuSources ? { ...meta.skuSources } : {},
      };
      const priceMapCents = new Map<number, number>();
      let productDirty = false;

      for (let i = 0; i < p.skus.length; i++) {
        const s = p.skus[i];
        const src = nextMeta.skuSources?.[s.id];
        if (src?.locked || src?.subVariant) {
          skippedLocked++;
          continue;
        }

        const oldSellingCents = Math.round(Number(s.price) * 100);
        const oldCostCents = src?.costPrice
          ? Math.round(Number(src.costPrice) * 100)
          : Math.round((oldSellingCents * 100) / (100 + pricing.markupPercent));

        let chosen:
          | { priceCents: number; url: string; shopName: string }
          | undefined;

        if (catOffers && catOffers.length > 0) {
          const spec = inferSkuSpec(s.name, src?.note);
          const { selected, hadCandidates } = selectBestCategoryOffer(
            catOffers,
            spec,
            oldCostCents,
            pricing.maxChangePercent
          );
          if (selected) {
            chosen = selected;
          } else if (hadCandidates) {
            skippedAnomaly++;
          }
        } else if (homeOffer && (p.skus.length === 1 || i === 0)) {
          const maxRatio = pricing.maxChangePercent / 100;
          if (
            oldCostCents === 0 ||
            Math.abs(homeOffer.priceCents - oldCostCents) / oldCostCents <= maxRatio
          ) {
            chosen = homeOffer;
          } else {
            skippedAnomaly++;
          }
        }

        if (!chosen) continue;
        matchedSkus++;

        const newCost = (chosen.priceCents / 100).toFixed(2);
        const newPrice = calcMarkedUpPrice(newCost, pricing.markupPercent);
        const newPriceCents = Math.round(Number(newPrice) * 100);

        const linkChanged =
          pricing.updateSupplierLinks && Boolean(chosen.url) && chosen.url !== src?.url;
        const priceChanged = newPriceCents !== oldSellingCents;
        const costChanged = newCost !== src?.costPrice;

        if (priceChanged) {
          updatedPrices++;
          priceMapCents.set(oldSellingCents, newPriceCents);
          const origCents = s.originalPrice ? Math.round(Number(s.originalPrice) * 100) : null;
          const bumpedOrig =
            origCents !== null && origCents <= newPriceCents
              ? calcMarkedUpPrice(newPrice, 15)
              : undefined;
          skuUpdates.push({
            id: s.id,
            price: newPrice,
            ...(bumpedOrig ? { originalPrice: bumpedOrig } : {}),
          });
        }

        if (linkChanged) updatedLinks++;

        if (priceChanged || linkChanged || costChanged) {
          productDirty = true;
          nextMeta.skuSources![s.id] = {
            url: pricing.updateSupplierLinks ? chosen.url : src?.url ?? chosen.url,
            shopName: pricing.updateSupplierLinks
              ? chosen.shopName
              : src?.shopName ?? chosen.shopName,
            costPrice: newCost,
            ...(src?.subVariant ? { subVariant: src.subVariant } : {}),
            ...(src?.note ? { note: src.note } : {}),
            ...(src?.locked ? { locked: true } : {}),
            stockStatus: "in_stock",
            ...(!linkChanged && typeof src?.stockCount === "number"
              ? { stockCount: src.stockCount }
              : {}),
            stockCheckedAt: nowIso,
            stockSource: "aiprice",
            lastSyncedAt: nowIso,
          };

          if (i === 0 && pricing.updateSupplierLinks) {
            nextMeta.defaultSourceUrl = chosen.url;
            nextMeta.defaultShopName = chosen.shopName;
          }
        }
      }

      if (productDirty || priceMapCents.size > 0) {
        updatedProducts++;
        productUpdates.push({
          id: p.id,
          description: replaceInlinePrices(p.description, priceMapCents) ?? p.description,
          descriptionEn: replaceInlinePrices(p.descriptionEn, priceMapCents) ?? p.descriptionEn,
          tutorial: replaceInlinePrices(p.tutorial, priceMapCents),
          supplierConfig: nextMeta,
        });
      }
    }

    if (skuUpdates.length > 0 || productUpdates.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const u of skuUpdates) {
          await tx.sku.update({
            where: { id: u.id },
            data: {
              price: u.price,
              ...(u.originalPrice ? { originalPrice: u.originalPrice } : {}),
            },
          });
        }
        for (const pu of productUpdates) {
          await tx.product.update({
            where: { id: pu.id },
            data: {
              description: pu.description,
              descriptionEn: pu.descriptionEn,
              tutorial: pu.tutorial,
              supplierConfig: pu.supplierConfig as unknown as object,
            },
          });
        }
      });
    }

    const summary =
      !homeHtml && fetchedCategories === 0
        ? `同步检查失败（无法连接比价源，已保留现有价格）`
        : `自动跟价 (+${pricing.markupPercent}%): 匹配 ${matchedSkus} 个规格，调价 ${updatedPrices} 个、换链 ${updatedLinks} 个，防错价跳过 ${skippedAnomaly} 个`;

    await setSetting("pricing", {
      lastSyncAt: nowIso,
      lastSyncSummary: summary,
    });

    console.info(
      `[PriceSync] by=${triggeredBy} home=${Boolean(homeHtml)} cats=${fetchedCategories}/${categoryUrls.size} matched=${matchedSkus} priceUpdates=${updatedPrices} linkUpdates=${updatedLinks} anomalySkipped=${skippedAnomaly}`
    );

    return {
      ran: true,
      triggeredBy,
      markupPercent: pricing.markupPercent,
      fetchedHome: Boolean(homeHtml),
      fetchedCategories,
      failedCategories,
      matchedSkus,
      updatedPrices,
      updatedLinks,
      updatedProducts,
      skippedLocked,
      skippedAnomaly,
      lastSyncAt: nowIso,
      summary,
    };
  } finally {
    try {
      await redis.del(SYNC_LOCK_KEY);
    } catch {
      // Ignore lock cleanup errors
    }
  }
}
