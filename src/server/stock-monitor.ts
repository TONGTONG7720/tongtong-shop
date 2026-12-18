import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import {
  extractProductSourceMeta,
  resolveSkuSource,
  sanitizeHttpUrl,
  type ProductSourceMeta,
  type UpstreamStockStatus,
} from "@/lib/supplier-sources";
import {
  FETCH_HEADERS,
  decodeHtml,
  mapWithConcurrency,
  normalizeComparePath,
  stripTags,
} from "@/server/price-sync";
import { getSetting, setSetting } from "@/server/settings";

export interface StockSyncResult {
  ran: boolean;
  reason?: string;
  triggeredBy: string;
  scannedSkus: number;
  inStockCount: number;
  outOfStockCount: number;
  preorderCount: number;
  unknownCount: number;
  updatedProducts: number;
  lastStockCheckAt: string;
  summary: string;
}

interface StockProbe {
  stockStatus: UpstreamStockStatus;
  stockCount: number | null;
  stockSource: "direct" | "aiprice";
}

interface DujiaoSkuEntry {
  specText: string;
  stockCount: number | null;
  soldOut: boolean;
  active: boolean;
}

interface DirectProbeBundle {
  defaultProbe?: StockProbe;
  dujiaoSkus?: DujiaoSkuEntry[];
}

interface AipriceEntry {
  stockStatus: UpstreamStockStatus;
  stockCount: number | null;
  shopPath?: string;
}

const FULL_STOCK_LOCK_KEY = "ai_shop:stock:sync_lock";
const STOCK_LOCK_TTL_SEC = 120;
const AIPRICE_CACHE_KEY = "ai_shop:stock:aiprice_cache";
const AIPRICE_CACHE_TTL_SEC = 1200;
const AIPRICE_COOLDOWN_KEY = "ai_shop:stock:aiprice_429_cooldown";
const AIPRICE_COOLDOWN_TTL_SEC = 1800;

const URL_TO_AIPRICE_SHOP_PATH: Record<string, string> = {
  "https://wzyp.cn/item/m29sx7": "/market/shop/ldxp-haozi719",
  "https://wzyp.cn/item/32x6wv": "/market/shop/ldxp-6yhgjopn",
  "https://wzyp.cn/item/5l7w4l": "/market/shop/ldxp-m7tvrnha",
  "https://wzyp.cn/item/z1a8dd": "/market/shop/ldxp-7kju4n9a",
  "https://wzyp.cn/item/nsiugy": "/market/shop/ldxp-aigptplus",
  "https://wzyp.cn/item/jptnsw": "/market/shop/ldxp-ixen9tks",
  "https://wzyp.cn/item/kzbean": "/market/shop/ldxp-9vx65euh",
  "https://wzyp.cn/item/kh9to5": "/market/shop/ldxp-mengze",
  "https://wzyp.cn/item/8jbjo7": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/1lbjtd": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/g79o4o": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/s70j6m": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/tidjyw": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/bryyhi": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/27y4i4": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/9chrx6": "/market/shop/ldxp-9zv1izho",
  "https://wzyp.cn/item/md3n4q": "/market/shop/ldxp-9zv1izho",
  "https://wzyp.cn/item/vefv37": "/market/shop/ldxp-mf950zrs",
  "https://wzyp.cn/item/gqgyy8": "/market/shop/ldxp-gueoi7z9",
  "https://wzyp.cn/item/vjfchk": "/market/shop/ldxp-aidp",
  "https://wzyp.cn/item/jrx4q0": "/market/shop/ldxp-aidp",
  "https://wzyp.cn/item/3ijm50": "/market/shop/ldxp-aidp",
  "https://wzyp.cn/item/7vjfmr": "/market/shop/ldxp-yunshuai",
  "https://wzyp.cn/item/yxtnpd": "/market/shop/ldxp-3v6xrtoj",
  "https://wzyp.cn/item/6cmdok": "/market/shop/ldxp-42ayntm3",
  "https://wzyp.cn/item/othscf": "/market/shop/ldxp-jyo0x15l",
  "https://wzyp.cn/item/1rukjt": "/market/shop/ldxp-aidijia",
  "https://wzyp.cn/item/i7s27p": "/market/shop/ldxp-aidijia",
  "https://wzyp.cn/item/p0qths": "/market/shop/ldxp-aidijia",
  "https://wzyp.cn/item/bdhr5p": "/market/shop/ldxp-zyc",
  "https://wzyp.cn/item/bezrai": "/market/shop/ldxp-wjgysheh",
  "https://wzyp.cn/item/8rone4": "/market/shop/ldxp-ujfekshb",
  "https://wzyp.cn/item/bmkltd": "/market/shop/ldxp-paxovovj",
  "https://wzyp.cn/item/9yshzf": "/market/shop/ldxp-paxovovj",
  "https://wzyp.cn/item/dzx3z0": "/market/shop/ldxp-a527dvfs",
  "https://wzyp.cn/item/lieej3": "/market/shop/ldxp-a527dvfs",
  "https://wzyp.cn/item/5qjp2a": "/market/shop/ldxp-aying",
  "https://wzyp.cn/item/6iqoo0": "/market/shop/ldxp-aying",
  "https://wzyp.cn/item/jyu4js": "/market/shop/ldxp-aying",
  "https://wzyp.cn/item/434bn8": "/market/shop/ldxp-j8canm9q",
  "https://wzyp.cn/item/3sbx8j": "/market/shop/ldxp-zpisrc7g",
  "https://wzyp.cn/item/ybdtrp": "/market/shop/ldxp-v3n6d2jm",
  "https://wzyp.cn/item/sigs7q": "/market/shop/ldxp-su0t2op3",
  "https://wzyp.cn/item/ob4vri": "/market/shop/ldxp-m24hf217",
  "https://wzyp.cn/item/wzwq1h": "/market/shop/ldxp-5ab1ga53",
  "https://wzyp.cn/item/vtjj17": "/market/shop/ldxp-5ab1ga53",
  "https://wzyp.cn/item/r89i9h": "/market/shop/ldxp-qgsfqugb",
  "https://wzyp.cn/item/b19n0d": "/market/shop/ldxp-qgsfqugb",
  "https://wzyp.cn/item/6lrcl8": "/market/shop/ldxp-yanwan",
  "https://wzyp.cn/item/rvtnsf": "/market/shop/ldxp-yanwan",
  "https://wzyp.cn/item/6irg1l": "/market/shop/ldxp-cloudborne",
  "https://wzyp.cn/item/7ospfc": "/market/shop/ldxp-z65qs0qg",
  "https://wzyp.cn/item/5seraw": "/market/shop/ldxp-lqan0nqh",
  "https://wzyp.cn/item/b0lfvi": "/market/shop/ldxp-nfcg5cvm",
  "https://wzyp.cn/item/xzqem0": "/market/shop/ldxp-3551zdcx",
  "https://wzyp.cn/item/xohjrp": "/market/shop/ldxp-fdgawkls",
  "https://wzyp.cn/item/3jazf9": "/market/shop/ldxp-j5jtn9uq",
  "https://wzyp.cn/item/3x3dhb": "/market/shop/ldxp-qiujiuyi",
  "https://wzyp.cn/item/5mpff3": "/market/shop/ldxp-cursor",
  "https://wzyp.cn/item/5x393c": "/market/shop/ldxp-86ca7ta7",
  "https://wzyp.cn/item/71im3b": "/market/shop/ldxp-86ca7ta7",
  "https://wzyp.cn/item/6veqpv": "/market/shop/ldxp-2tf3cyfl",
  "https://wzyp.cn/item/dhifhf": "/market/shop/ldxp-2tf3cyfl",
  "https://wzyp.cn/item/86zjhe": "/market/shop/ldxp-2fwnneys",
  "https://wzyp.cn/item/aamw6x": "/market/shop/ldxp-pmpequ1w",
  "https://wzyp.cn/item/i1fx39": "/market/shop/ldxp-a24520n6",
  "https://wzyp.cn/item/mbeix5": "/market/shop/ldxp-z6i0vz0q",
  "https://wzyp.cn/item/o4kitn": "/market/shop/ldxp-cxqc168",
  "https://wzyp.cn/item/whw1yk": "/market/shop/ldxp-ouj1hpbv",
};

function normalizeSpecMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^(?:类型|规格|套餐|区域|地区|节点|版本|面额|时长)[:：\s]*/i, "")
    .replace(/[\s·•|/\\()（）[\]【】\-_:：'"`]/g, "")
    .trim();
}

function isAipriceProtectedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === "wzyp.cn" ||
    h.endsWith(".wzyp.cn") ||
    h === "catfk.com" ||
    h.endsWith(".catfk.com") ||
    h === "cdstools.shop" ||
    h.endsWith(".cdstools.shop")
  );
}

function parseDujiaoSkus(rawSkus: unknown): DujiaoSkuEntry[] {
  if (!Array.isArray(rawSkus)) return [];
  const list: DujiaoSkuEntry[] = [];
  for (const item of rawSkus) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const active = rec.is_active !== false;
    const soldOut = Boolean(rec.is_sold_out);
    const sv = rec.spec_values;
    let specText = "";
    if (typeof sv === "string") {
      specText = sv;
    } else if (sv && typeof sv === "object") {
      const svObj = sv as Record<string, unknown>;
      specText = Object.values(svObj)
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" ");
    }
    if (!specText && typeof rec.sku_code === "string") {
      specText = rec.sku_code;
    }
    const rawQty = rec.stock_count ?? rec.available_stock ?? rec.stock;
    const stockCount =
      typeof rawQty === "number" && Number.isFinite(rawQty) && rawQty >= 0
        ? Math.floor(rawQty)
        : null;
    list.push({
      specText: specText || "默认",
      stockCount: soldOut || !active ? 0 : stockCount,
      soldOut,
      active,
    });
  }
  return list;
}

function resolveDujiaoVariantProbe(
  entries: DujiaoSkuEntry[],
  subVariant?: string,
  skuName?: string
): StockProbe {
  if (entries.length === 0) {
    return { stockStatus: "unknown", stockCount: null, stockSource: "direct" };
  }

  const activeEntries = entries.filter((e) => e.active);
  if (entries.length === 1) {
    const only = entries[0];
    const isOut = !only.active || only.soldOut || only.stockCount === 0;
    return {
      stockStatus: isOut ? "out_of_stock" : "in_stock",
      stockCount: isOut ? 0 : only.stockCount,
      stockSource: "direct",
    };
  }

  const hints = [subVariant, skuName].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );

  for (const hint of hints) {
    const normHint = normalizeSpecMatchText(hint);
    if (!normHint) continue;

    const exact = activeEntries.find((e) => normalizeSpecMatchText(e.specText) === normHint);
    if (exact) {
      const isOut = exact.soldOut || exact.stockCount === 0;
      return {
        stockStatus: isOut ? "out_of_stock" : "in_stock",
        stockCount: isOut ? 0 : exact.stockCount,
        stockSource: "direct",
      };
    }

    const fuzzy = activeEntries.find((e) => {
      const normSpec = normalizeSpecMatchText(e.specText);
      return (
        normSpec.length >= 2 &&
        (normHint.includes(normSpec) || normSpec.includes(normHint))
      );
    });
    if (fuzzy) {
      const isOut = fuzzy.soldOut || fuzzy.stockCount === 0;
      return {
        stockStatus: isOut ? "out_of_stock" : "in_stock",
        stockCount: isOut ? 0 : fuzzy.stockCount,
        stockSource: "direct",
      };
    }
  }

  const pool = activeEntries.length > 0 ? activeEntries : entries;
  const anyInStock = pool.some((e) => e.active && !e.soldOut && e.stockCount !== 0);
  const counts = pool
    .filter((e) => e.active && !e.soldOut && typeof e.stockCount === "number" && e.stockCount > 0)
    .map((e) => e.stockCount as number);
  return {
    stockStatus: anyInStock ? "in_stock" : "out_of_stock",
    stockCount: anyInStock && counts.length > 0 ? Math.max(...counts) : anyInStock ? null : 0,
    stockSource: "direct",
  };
}

function parseAcgItemProbe(html: string): StockProbe | null {
  const vm = html.match(/setVar\("_var_item",\s*(\{[\s\S]*?\})\);/);
  if (!vm) return null;
  try {
    const item = JSON.parse(vm[1]) as Record<string, unknown>;
    if (Number(item.status) !== 1) {
      return { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" };
    }
    const rawStockNum =
      typeof item.stock_raw === "number" && Number.isFinite(item.stock_raw)
        ? Math.floor(item.stock_raw)
        : typeof item.stock === "number" && Number.isFinite(item.stock)
          ? Math.floor(item.stock)
          : typeof item.stock === "string" && /^\d+$/.test(item.stock.trim())
            ? Number(item.stock.trim())
            : null;

    const zeroStock =
      item.is_stock === false ||
      rawStockNum === 0 ||
      item.stock === 0 ||
      item.stock === "0";

    if (zeroStock) {
      const isPreorder =
        item.reservation_enabled === true || item.reservation_enabled === 1;
      return {
        stockStatus: isPreorder ? "preorder" : "out_of_stock",
        stockCount: 0,
        stockSource: "direct",
      };
    }

    return {
      stockStatus: "in_stock",
      stockCount: rawStockNum !== null && rawStockNum > 0 ? rawStockNum : null,
      stockSource: "direct",
    };
  } catch {
    return null;
  }
}

async function fetchTextSafe(url: string, init?: RequestInit, timeoutMs = 8000) {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { ...FETCH_HEADERS, ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    return { status: res.status, ok: res.ok, contentType: res.headers.get("content-type") ?? "", text };
  } catch {
    return null;
  }
}

async function probeDirectUrl(rawUrl: string): Promise<DirectProbeBundle | null> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (isAipriceProtectedHost(u.hostname)) return null;

  // 1. 16688.com.cn JSON API (`stock_available_quantity === -1` means unlimited stock)
  const m16 = u.pathname.match(/\/goods\/(G\d+)/i);
  if (u.hostname.includes("16688.com.cn") && m16) {
    const res = await fetchTextSafe("https://www.16688.com.cn/shopApi/goods/detail", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ goods_no: m16[1] }),
    });
    if (!res || !res.text.trim().startsWith("{")) return null;
    try {
      const j = JSON.parse(res.text) as {
        code?: number;
        msg?: string;
        data?: { stock_available_quantity?: number; status?: number };
      };
      if (j.code !== 1 || !j.data) {
        const offlineMsg = `${j.msg ?? ""}`;
        if (/下架|不存在|售罄|已删/.test(offlineMsg)) {
          return {
            defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
          };
        }
        return null;
      }
      if (typeof j.data.status === "number" && j.data.status !== 1) {
        return {
          defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
        };
      }
      const qty = j.data.stock_available_quantity;
      if (typeof qty === "number" && Number.isFinite(qty)) {
        if (qty === -1) {
          return {
            defaultProbe: { stockStatus: "in_stock", stockCount: null, stockSource: "direct" },
          };
        }
        if (qty <= 0) {
          return {
            defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
          };
        }
        return {
          defaultProbe: {
            stockStatus: "in_stock",
            stockCount: Math.floor(qty),
            stockSource: "direct",
          },
        };
      }
      return {
        defaultProbe: { stockStatus: "in_stock", stockCount: null, stockSource: "direct" },
      };
    } catch {
      return null;
    }
  }

  // 2. Dujiao-Next `/products/<slug>` public JSON API
  if (u.pathname.includes("/products/")) {
    const slug = decodeURIComponent(u.pathname.split("/products/")[1].split(/[/?#]/)[0]);
    if (slug) {
      const apiRes = await fetchTextSafe(
        `${u.origin}/api/v1/public/products/${encodeURIComponent(slug)}`
      );
      if (apiRes && apiRes.ok && apiRes.contentType.includes("json")) {
        try {
          const j = JSON.parse(apiRes.text) as { data?: { skus?: unknown[]; is_active?: boolean } };
          if (j.data) {
            if (j.data.is_active === false) {
              return {
                defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
              };
            }
            const dujiaoSkus = parseDujiaoSkus(j.data.skus);
            if (dujiaoSkus.length > 0) {
              return { dujiaoSkus };
            }
          }
        } catch {
          // Fall through to HTML check below
        }
      }
    }
  }

  // 3. Kmdian `/p/KMxxxx` JSON API
  if (u.hostname.includes("kmdian.com")) {
    const km = u.pathname.match(/\/p\/(KM\d+)/i)?.[1];
    if (km) {
      const kmRes = await fetchTextSafe(`${u.origin}/api/v1/item/${km}`);
      if (kmRes && kmRes.ok && kmRes.text.trim().startsWith("{")) {
        try {
          const j = JSON.parse(kmRes.text) as {
            data?: { product?: { stock?: number; status?: number } };
          };
          const prod = j.data?.product;
          if (!prod) {
            return {
              defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
            };
          }
          if (typeof prod.status === "number" && prod.status !== 1) {
            return {
              defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
            };
          }
          const stock = typeof prod.stock === "number" ? Math.floor(prod.stock) : null;
          if (stock === 0) {
            return {
              defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
            };
          }
          return {
            defaultProbe: {
              stockStatus: "in_stock",
              stockCount: stock !== null && stock > 0 ? stock : null,
              stockSource: "direct",
            },
          };
        } catch {
          // Fall through to HTML
        }
      }
    }
  }

  // 4. Generic SSR HTML (ACG-Faka, Dujiaoka, Schema.org InStock/OutOfStock, 404/410)
  const pageRes = await fetchTextSafe(rawUrl);
  if (!pageRes) return null;

  if (pageRes.status === 404 || pageRes.status === 410) {
    return {
      defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
    };
  }
  if (!pageRes.ok || pageRes.text.length < 300) return null;

  const html = pageRes.text;

  // 4a. ACG-Faka `_var_item`
  const acg = parseAcgItemProbe(html);
  if (acg) return { defaultProbe: acg };

  // 4a-2. Next.js Flight / SSR JSON explicit numeric stock (e.g. `"stock_available":22474`)
  // Evaluated before generic Schema.org markers because some stores emit stale OutOfStock JSON-LD.
  const stockAvailMatch = html.match(/\\?"stock_available\\?"\s*:\s*(\d+)/);
  if (stockAvailMatch) {
    const qty = Number(stockAvailMatch[1]);
    if (Number.isFinite(qty)) {
      return {
        defaultProbe: {
          stockStatus: qty > 0 ? "in_stock" : "out_of_stock",
          stockCount: qty,
          stockSource: "direct",
        },
      };
    }
  }

  // 4b. Schema.org availability
  const hasSchemaOut = /schema\.org\/OutOfStock/i.test(html);
  const hasSchemaIn = /schema\.org\/InStock/i.test(html);
  if (hasSchemaIn || hasSchemaOut) {
    return {
      defaultProbe: {
        stockStatus: hasSchemaIn ? "in_stock" : "out_of_stock",
        stockCount: hasSchemaIn ? null : 0,
        stockSource: "direct",
      },
    };
  }

  // 4c. Dujiaoka / explicit inventory counters (e.g. `库存：27` / `库存(1574)`)
  const plain = stripTags(html);
  const stockCountMatch = plain.match(/库存[：:\s(（]*(\d+)[)）\s]*/);
  if (stockCountMatch) {
    const qty = Number(stockCountMatch[1]);
    if (Number.isFinite(qty)) {
      return {
        defaultProbe: {
          stockStatus: qty > 0 ? "in_stock" : "out_of_stock",
          stockCount: qty,
          stockSource: "direct",
        },
      };
    }
  }

  // 4d. ZeroAi / Astro runtime explicit boolean markers
  if (/"in_stock"\s*:\s*false|"is_sold_out"\s*:\s*true/i.test(html)) {
    return {
      defaultProbe: { stockStatus: "out_of_stock", stockCount: 0, stockSource: "direct" },
    };
  }
  if (/"in_stock"\s*:\s*true|"stock_available"\s*:\s*true/i.test(html)) {
    return {
      defaultProbe: { stockStatus: "in_stock", stockCount: null, stockSource: "direct" },
    };
  }

  return null;
}

function parseAipriceShopProductsJson(html: string): Array<{
  url: string;
  stockCount: number | null;
  inStock: boolean;
}> {
  const m = html.match(
    /<script\b[^>]*id="shop-products-data"[^>]*>([\s\S]*?)<\/script>/i
  );
  if (!m) return [];
  try {
    const parsed = JSON.parse(m[1]) as { p?: unknown[] };
    if (!Array.isArray(parsed.p)) return [];
    const results: Array<{ url: string; stockCount: number | null; inStock: boolean }> = [];
    for (const row of parsed.p) {
      if (!Array.isArray(row) || row.length < 8) continue;
      const url = sanitizeHttpUrl(row[5]);
      if (!url) continue;
      const qty = typeof row[6] === "number" && Number.isFinite(row[6]) ? Math.floor(row[6]) : null;
      const inStock = row[7] === 1 || (qty !== null && qty > 0);
      results.push({ url, stockCount: inStock ? qty : 0, inStock });
    }
    return results;
  } catch {
    return [];
  }
}

async function buildAipriceStockIndex(opts: {
  fullScan: boolean;
  unresolvedUrls: Set<string>;
  urlToShopName: Map<string, string>;
  compareUrls: Set<string>;
}): Promise<Map<string, AipriceEntry>> {
  const stockByUrl = new Map<string, AipriceEntry>();

  try {
    const cached = await redis.get(AIPRICE_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, AipriceEntry>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.stockStatus) stockByUrl.set(k, v);
      }
      if (stockByUrl.size > 0) return stockByUrl;
    }
  } catch {
    // Ignore cache read error
  }

  try {
    const cooling = await redis.get(AIPRICE_COOLDOWN_KEY);
    if (cooling) return stockByUrl;
  } catch {
    // Ignore Redis check error
  }

  let abortedBy429 = false;
  function trigger429Cooldown() {
    if (abortedBy429) return;
    abortedBy429 = true;
    console.warn("[StockMonitor] aiprice.club returned HTTP 429, enabling 30m cooldown");
    void redis
      .set(AIPRICE_COOLDOWN_KEY, "1", "EX", AIPRICE_COOLDOWN_TTL_SEC)
      .catch(() => {});
  }

  const fetchedShopPaths = new Set<string>();

  async function fetchShopPage(shopPath: string) {
    if (abortedBy429 || fetchedShopPaths.has(shopPath)) return;
    fetchedShopPaths.add(shopPath);
    const res = await fetchTextSafe(`https://aiprice.club${shopPath}`, undefined, 9000);
    if (!res) return;
    if (res.status === 429) {
      trigger429Cooldown();
      return;
    }
    if (!res.ok) return;

    const jsonRows = parseAipriceShopProductsJson(res.text);
    for (const entry of jsonRows) {
      stockByUrl.set(entry.url, {
        stockStatus: entry.inStock ? "in_stock" : "out_of_stock",
        stockCount: entry.stockCount,
        shopPath,
      });
    }

    if (jsonRows.length === 0) {
      for (const m of res.text.matchAll(/<tr\b[^>]*class="flat-product-row"[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const row = m[1];
        const hrefRaw =
          row.match(/<a\b[^>]*class="product-link"[^>]*href="([^"]+)"/i)?.[1] ??
          row.match(/<a\b[^>]*href="([^"]+)"[^>]*class="product-link"/i)?.[1];
        const href = hrefRaw ? sanitizeHttpUrl(decodeHtml(hrefRaw)) : undefined;
        if (!href) continue;

        const inBadge = row.match(/<span\b[^>]*class="stock-badge-in-stock"[^>]*>([\s\S]*?)<\/span>/i)?.[1];
        const outBadge = /stock-badge[^"]*out|缺货|售罄/i.test(row);
        if (inBadge !== undefined) {
          const clean = stripTags(inBadge);
          const num = /^\d+$/.test(clean) ? Number(clean) : null;
          const isIn = num === null || num > 0;
          stockByUrl.set(href, {
            stockStatus: isIn ? "in_stock" : "out_of_stock",
            stockCount: isIn ? num : 0,
            shopPath,
          });
        } else if (outBadge) {
          stockByUrl.set(href, {
            stockStatus: "out_of_stock",
            stockCount: 0,
            shopPath,
          });
        }
      }
    }
  }

  // 1. Fetch explicitly mapped shops first so resolved wzyp.cn URLs avoid redundant category scrapes.
  const mappedShopsToFetch = new Set<string>();
  for (const url of opts.unresolvedUrls) {
    if (stockByUrl.has(url)) continue;
    const mapped = URL_TO_AIPRICE_SHOP_PATH[url];
    if (mapped) mappedShopsToFetch.add(mapped);
  }

  if (mappedShopsToFetch.size > 0) {
    await mapWithConcurrency(Array.from(mappedShopsToFetch), 1, 650, fetchShopPage);
  }

  if (abortedBy429) return stockByUrl;

  const hasRemainingUnresolved = Array.from(opts.unresolvedUrls).some(
    (url) => !stockByUrl.has(url)
  );
  if (hasRemainingUnresolved) {
    const pagesToFetch = new Set<string>(["https://aiprice.club/"]);
    for (const cu of opts.compareUrls) {
      const p = normalizeComparePath(cu);
      if (p) pagesToFetch.add(`https://aiprice.club${p}`);
    }

    const shopPathByName = new Map<string, string>();
    const rowMatchedShopPaths = new Set<string>();

    await mapWithConcurrency(Array.from(pagesToFetch), 1, 650, async (pageUrl) => {
      if (abortedBy429) return;
      const res = await fetchTextSafe(pageUrl, undefined, 9000);
      if (!res) return;
      if (res.status === 429) {
        trigger429Cooldown();
        return;
      }
      if (!res.ok) return;

      if (pageUrl === "https://aiprice.club/") {
        for (const m of res.text.matchAll(/<tr\b[^>]*data-px-row[^>]*>([\s\S]*?)<\/tr>/gi)) {
          const row = m[1];
          const hrefRaw = row.match(/<a\b[^>]*class="px-best"[^>]*href="([^"]+)"/i)?.[1];
          const href = hrefRaw ? sanitizeHttpUrl(decodeHtml(hrefRaw)) : undefined;
          const ok = /class="[^"]*px-badge\s+px-ok[^"]*"/i.test(row);
          const no = /class="[^"]*px-badge\s+px-no[^"]*"/i.test(row);
          if (href && (ok || no)) {
            const prev = stockByUrl.get(href);
            stockByUrl.set(href, {
              stockStatus: prev?.stockStatus === "in_stock" || ok ? "in_stock" : "out_of_stock",
              stockCount: prev?.stockStatus === "in_stock" || ok ? null : 0,
            });
          }
        }
        return;
      }

      let currentShopPath: string | undefined;
      for (const m of res.text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const row = m[1];
        const shopMatch =
          row.match(/<a\b[^>]*class="cx-shop-name"[^>]*href="(\/market\/shop\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/i) ??
          row.match(/<a\b[^>]*href="(\/market\/shop\/[^"#?]+)"[^>]*class="cx-shop-name"[^>]*>([\s\S]*?)<\/a>/i);
        if (shopMatch) {
          currentShopPath = shopMatch[1];
          const cleanName = stripTags(shopMatch[2]);
          if (cleanName) shopPathByName.set(cleanName, currentShopPath);
        }

        const hrefRaw =
          row.match(/<a\b[^>]*class="cx-buy[^"]*"[^>]*href="([^"]+)"/i)?.[1] ??
          row.match(/<a\b[^>]*href="([^"]+)"[^>]*class="cx-buy[^"]*"/i)?.[1];
        const href = hrefRaw ? sanitizeHttpUrl(decodeHtml(hrefRaw)) : undefined;

        if (href && opts.unresolvedUrls.has(href) && currentShopPath) {
          rowMatchedShopPaths.add(currentShopPath);
        }

        const ok = /class="[^"]*cx-status\s+cx-ok[^"]*"/i.test(row);
        const no = /class="[^"]*cx-status\s+cx-no[^"]*"/i.test(row);
        if (href && (ok || no)) {
          const prev = stockByUrl.get(href);
          const resolvedInStock = prev?.stockStatus === "in_stock" || ok;
          stockByUrl.set(href, {
            stockStatus: resolvedInStock ? "in_stock" : "out_of_stock",
            stockCount: resolvedInStock ? null : 0,
            shopPath: currentShopPath ?? prev?.shopPath,
          });
        }
      }
    });

    if (abortedBy429) return stockByUrl;

    const extraShopsToFetch = new Set<string>();
    for (const url of opts.unresolvedUrls) {
      if (stockByUrl.has(url)) continue;
      const shopName = opts.urlToShopName.get(url);
      if (shopName) {
        for (const [apName, apPath] of shopPathByName.entries()) {
          if (apName === shopName || apName.includes(shopName) || shopName.includes(apName)) {
            if (!fetchedShopPaths.has(apPath)) extraShopsToFetch.add(apPath);
          }
        }
      }
    }
    for (const sp of rowMatchedShopPaths) {
      if (!fetchedShopPaths.has(sp)) extraShopsToFetch.add(sp);
    }

    if (extraShopsToFetch.size > 0) {
      await mapWithConcurrency(Array.from(extraShopsToFetch), 1, 650, fetchShopPage);
    }
  }

  if (opts.fullScan && !abortedBy429 && stockByUrl.size > 0) {
    try {
      await redis.set(
        AIPRICE_CACHE_KEY,
        JSON.stringify(Object.fromEntries(stockByUrl)),
        "EX",
        AIPRICE_CACHE_TTL_SEC
      );
    } catch {
      // Ignore cache write errors
    }
  }

  return stockByUrl;
}

/**
 * Probes upstream supplier pages (direct platform APIs + aiprice.club shop index)
 * and persists per-SKU stock status onto `Product.supplierConfig.skuSources`.
 */
export async function syncUpstreamStock(opts?: {
  force?: boolean;
  productId?: string;
  triggeredBy?: string;
}): Promise<StockSyncResult> {
  const force = opts?.force === true;
  const productId = opts?.productId;
  const triggeredBy = opts?.triggeredBy ?? "worker";
  const fullScan = !productId;
  const pricing = await getSetting("pricing");

  if (!force && !productId) {
    if (!pricing.stockMonitorEnabled) {
      return {
        ran: false,
        reason: "DISABLED",
        triggeredBy,
        scannedSkus: 0,
        inStockCount: 0,
        outOfStockCount: 0,
        preorderCount: 0,
        unknownCount: 0,
        updatedProducts: 0,
        lastStockCheckAt: pricing.lastStockCheckAt,
        summary: pricing.lastStockSummary,
      };
    }
    const lastMs = pricing.lastStockCheckAt ? Date.parse(pricing.lastStockCheckAt) : 0;
    const intervalMs = Math.max(1, pricing.stockCheckIntervalMinutes || 5) * 60_000;
    if (lastMs > 0 && Date.now() - lastMs < intervalMs) {
      return {
        ran: false,
        reason: "INTERVAL_NOT_DUE",
        triggeredBy,
        scannedSkus: 0,
        inStockCount: 0,
        outOfStockCount: 0,
        preorderCount: 0,
        unknownCount: 0,
        updatedProducts: 0,
        lastStockCheckAt: pricing.lastStockCheckAt,
        summary: pricing.lastStockSummary,
      };
    }
  }

  const lockKey = productId ? `ai_shop:stock:lock:${productId}` : FULL_STOCK_LOCK_KEY;
  let acquired = false;
  try {
    const res = await redis.set(lockKey, "1", "EX", STOCK_LOCK_TTL_SEC, "NX");
    acquired = res === "OK";
  } catch {
    acquired = true;
  }

  if (!acquired) {
    return {
      ran: false,
      reason: "LOCK_HELD",
      triggeredBy,
      scannedSkus: 0,
      inStockCount: 0,
      outOfStockCount: 0,
      preorderCount: 0,
      unknownCount: 0,
      updatedProducts: 0,
      lastStockCheckAt: pricing.lastStockCheckAt,
      summary: pricing.lastStockSummary,
    };
  }

  try {
    const products = await prisma.product.findMany({
      where: productId ? { id: productId } : { status: "ACTIVE" },
      include: {
        skus: {
          where: { status: "ACTIVE" },
          orderBy: [{ sort: "asc" }, { price: "asc" }],
        },
      },
    });

    const directCandidateUrls = new Set<string>();
    const urlToShopName = new Map<string, string>();
    const compareUrls = new Set<string>();
    const protectedUrls = new Set<string>();

    for (const p of products) {
      const meta = extractProductSourceMeta(p.supplierConfig);
      if (meta.compareUrl && meta.compareUrl.includes("aiprice.club")) {
        compareUrls.add(meta.compareUrl);
      }
      for (const s of p.skus) {
        const resolved = resolveSkuSource(p.supplierConfig, s.id);
        if (!resolved.url) continue;
        if (resolved.shopName) urlToShopName.set(resolved.url, resolved.shopName);
        try {
          const host = new URL(resolved.url).hostname;
          if (isAipriceProtectedHost(host)) {
            protectedUrls.add(resolved.url);
          } else {
            directCandidateUrls.add(resolved.url);
          }
        } catch {
          // Ignore malformed URL
        }
      }
    }

    const directResults = new Map<string, DirectProbeBundle | null>();
    await mapWithConcurrency(Array.from(directCandidateUrls), 6, 40, async (url) => {
      directResults.set(url, await probeDirectUrl(url));
    });

    const unresolvedUrls = new Set<string>(protectedUrls);
    for (const url of directCandidateUrls) {
      if (!directResults.get(url)) {
        unresolvedUrls.add(url);
      }
    }

    const aipriceIndex =
      unresolvedUrls.size > 0
        ? await buildAipriceStockIndex({
            fullScan,
            unresolvedUrls,
            urlToShopName,
            compareUrls,
          })
        : new Map<string, AipriceEntry>();

    const nowIso = new Date().toISOString();
    let scannedSkus = 0;
    let inStockCount = 0;
    let outOfStockCount = 0;
    let preorderCount = 0;
    let unknownCount = 0;
    let updatedProducts = 0;

    const productUpdates: Array<{ id: string; supplierConfig: ProductSourceMeta }> = [];

    for (const p of products) {
      const meta = extractProductSourceMeta(p.supplierConfig);
      const nextMeta: ProductSourceMeta = {
        ...meta,
        skuSources: meta.skuSources ? { ...meta.skuSources } : {},
      };
      let productDirty = false;

      for (const s of p.skus) {
        const resolved = resolveSkuSource(p.supplierConfig, s.id);
        if (!resolved.url) continue;
        scannedSkus++;

        const existing = nextMeta.skuSources?.[s.id];
        let probe: StockProbe | undefined;

        const directBundle = directResults.get(resolved.url);
        if (directBundle?.dujiaoSkus && directBundle.dujiaoSkus.length > 0) {
          const variantProbe = resolveDujiaoVariantProbe(
            directBundle.dujiaoSkus,
            resolved.subVariant,
            s.name
          );
          if (variantProbe.stockStatus !== "unknown") {
            probe = variantProbe;
          }
        } else if (
          directBundle?.defaultProbe &&
          directBundle.defaultProbe.stockStatus !== "unknown"
        ) {
          probe = directBundle.defaultProbe;
        }

        if (!probe) {
          const apEntry = aipriceIndex.get(resolved.url);
          if (apEntry && apEntry.stockStatus !== "unknown") {
            probe = {
              stockStatus: apEntry.stockStatus,
              stockCount: apEntry.stockCount,
              stockSource: "aiprice",
            };
          }
        }

        // Fallback safely on transient probe miss: keep prior known status instead of disabling live SKUs
        const effectiveStatus: UpstreamStockStatus =
          probe?.stockStatus ?? existing?.stockStatus ?? "unknown";
        const effectiveCount =
          probe !== undefined
            ? probe.stockCount
            : existing?.stockCount !== undefined
              ? existing.stockCount
              : null;
        const effectiveSource = probe?.stockSource ?? existing?.stockSource;
        const effectiveCheckedAt = probe ? nowIso : existing?.stockCheckedAt ?? nowIso;

        if (effectiveStatus === "in_stock") inStockCount++;
        else if (effectiveStatus === "out_of_stock") outOfStockCount++;
        else if (effectiveStatus === "preorder") preorderCount++;
        else unknownCount++;

        const nextEntry = {
          ...(existing ?? {
            url: resolved.url,
            ...(resolved.shopName ? { shopName: resolved.shopName } : {}),
            ...(resolved.costPrice ? { costPrice: resolved.costPrice } : {}),
            ...(resolved.subVariant ? { subVariant: resolved.subVariant } : {}),
            ...(resolved.note ? { note: resolved.note } : {}),
            ...(resolved.locked ? { locked: true } : {}),
            ...(resolved.lastSyncedAt ? { lastSyncedAt: resolved.lastSyncedAt } : {}),
          }),
          stockStatus: effectiveStatus,
          stockCount: effectiveCount,
          stockCheckedAt: effectiveCheckedAt,
          ...(effectiveSource ? { stockSource: effectiveSource } : {}),
        };

        if (
          !existing ||
          existing.stockStatus !== nextEntry.stockStatus ||
          (existing.stockCount ?? null) !== (nextEntry.stockCount ?? null) ||
          existing.stockCheckedAt !== nextEntry.stockCheckedAt ||
          existing.stockSource !== nextEntry.stockSource
        ) {
          productDirty = true;
          nextMeta.skuSources![s.id] = nextEntry;
        }
      }

      if (productDirty) {
        updatedProducts++;
        productUpdates.push({ id: p.id, supplierConfig: nextMeta });
      }
    }

    if (productUpdates.length > 0) {
      await prisma.$transaction(
        productUpdates.map((pu) =>
          prisma.product.update({
            where: { id: pu.id },
            data: { supplierConfig: pu.supplierConfig as unknown as object },
          })
        )
      );
    }

    const summary = `库存巡检 ${scannedSkus} 规格：有货 ${inStockCount} · 缺货 ${outOfStockCount} · 可预订 ${preorderCount} · 待识别 ${unknownCount}`;

    if (fullScan) {
      await setSetting("pricing", {
        lastStockCheckAt: nowIso,
        lastStockSummary: summary,
      });
    }

    console.info(
      `[StockMonitor] by=${triggeredBy} scope=${productId ?? "ALL"} scanned=${scannedSkus} inStock=${inStockCount} outOfStock=${outOfStockCount} preorder=${preorderCount} unknown=${unknownCount} updatedProducts=${updatedProducts}`
    );

    return {
      ran: true,
      triggeredBy,
      scannedSkus,
      inStockCount,
      outOfStockCount,
      preorderCount,
      unknownCount,
      updatedProducts,
      lastStockCheckAt: fullScan ? nowIso : pricing.lastStockCheckAt,
      summary,
    };
  } finally {
    try {
      await redis.del(lockKey);
    } catch {
      // Ignore lock cleanup errors
    }
  }
}
