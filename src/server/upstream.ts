import crypto from "crypto";
import {
  Prisma,
  prisma,
  type Order,
  type SkuSupplierMap,
  type UpstreamStore,
} from "@/lib/prisma";
import { createCommissionForCompletedOrder } from "@/server/affiliate";
import { notifyAdmins, sendOrderDeliveryEmail } from "@/server/notify";
import { getSetting } from "@/server/settings";

export type UpstreamAdapterType = "rainbow" | "acgfaka" | "generic_json" | "sandbox";

export const UPSTREAM_ADAPTER_LABELS: Record<UpstreamAdapterType, string> = {
  rainbow: "彩虹发卡 / 云商城 API",
  acgfaka: "异次元发卡 (ACG-Faka)",
  generic_json: "通用 REST JSON 货源协议",
  sandbox: "本地沙盒模拟货源（无需外部店铺）",
};

interface QuoteResult {
  unitPrice: number | null;
  stock: number | null;
  raw?: unknown;
  error?: string;
}

type PurchaseResult =
  | {
      ok: true;
      remoteOrderNo: string;
      unitCost: number;
      cards: string[];
      balanceAfter?: number;
      raw?: unknown;
    }
  | {
      ok: false;
      error: string;
      raw?: unknown;
    };

interface UpstreamProtocolAdapter {
  getBalance(store: UpstreamStore): Promise<{ ok: boolean; balance: number | null; message?: string }>;
  getQuote(store: UpstreamStore, map: SkuSupplierMap): Promise<QuoteResult>;
  purchase(
    store: UpstreamStore,
    map: SkuSupplierMap,
    input: { orderNo: string; quantity: number; unitPrice: number; contactEmail?: string }
  ): Promise<PurchaseResult>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function buildAsciiMd5Sign(
  params: Record<string, string | number | null | undefined>,
  secret: string
): string {
  const keys = Object.keys(params)
    .filter((k) => {
      if (k === "sign" || k === "sign_type") return false;
      const val = params[k];
      return val !== undefined && val !== null && String(val) !== "";
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const raw = keys.map((k) => `${k}=${params[k]}`).join("&") + secret;
  return crypto.createHash("md5").update(raw).digest("hex").toLowerCase();
}

function extractCardsFromPayload(payload: unknown): string[] {
  if (typeof payload === "string") {
    return payload
      .split(/\r?\n|[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (Array.isArray(payload)) {
    return payload
      .map((item) => {
        if (typeof item === "string") return item.trim();
        const obj = asRecord(item);
        const direct = obj.card ?? obj.km ?? obj.kami ?? obj.content ?? obj.secret ?? obj.code;
        return typeof direct === "string" ? direct.trim() : "";
      })
      .filter(Boolean);
  }
  const obj = asRecord(payload);
  const dataObj = asRecord(obj.data);
  const candidates = [
    obj.cards,
    obj.kmdata,
    obj.km,
    obj.kami,
    obj.secret,
    dataObj.cards,
    dataObj.kmdata,
    dataObj.km,
    dataObj.kami,
    dataObj.secret,
    dataObj.list,
  ];
  for (const cand of candidates) {
    if (cand !== undefined && cand !== null) {
      const parsed = extractCardsFromPayload(cand);
      if (parsed.length > 0) return parsed;
    }
  }
  return [];
}

async function fetchJsonSafe(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; data: Record<string, unknown>; text: string }> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as unknown;
    return { ok: res.ok, status: res.status, data: asRecord(parsed), text };
  } catch {
    return { ok: false, status: res.status, data: {}, text };
  }
}

const rainbowAdapter: UpstreamProtocolAdapter = {
  async getBalance(store) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const extra = asRecord(store.extraConfig);
    const customPath = typeof extra.balancePath === "string" ? extra.balancePath : "";
    const url = customPath
      ? `${base}${customPath.startsWith("/") ? "" : "/"}${customPath}`
      : `${base}/api.php?act=user&user=${encodeURIComponent(store.merchantId)}&key=${encodeURIComponent(store.apiKey)}`;

    try {
      const { ok, status, data } = await fetchJsonSafe(url);
      if (!ok) return { ok: false, balance: null, message: `HTTP ${status}` };
      const dataObj = asRecord(data.data);
      const balance =
        toNumberOrNull(data.rmb) ??
        toNumberOrNull(data.money) ??
        toNumberOrNull(data.balance) ??
        toNumberOrNull(dataObj.balance);
      if (balance === null) {
        return {
          ok: false,
          balance: null,
          message: typeof data.msg === "string" ? data.msg : "接口未返回余额字段",
        };
      }
      return { ok: true, balance };
    } catch (err) {
      return {
        ok: false,
        balance: null,
        message: err instanceof Error ? err.message : "连接超时",
      };
    }
  },

  async getQuote(store, map) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const extra = asRecord(store.extraConfig);
    const customPath = typeof extra.quotePath === "string" ? extra.quotePath : "";
    const url = customPath
      ? `${base}${customPath.startsWith("/") ? "" : "/"}${customPath}?tid=${encodeURIComponent(map.remoteProductId)}`
      : `${base}/api.php?act=goodsdetails&tid=${encodeURIComponent(map.remoteProductId)}&user=${encodeURIComponent(store.merchantId)}&key=${encodeURIComponent(store.apiKey)}`;

    try {
      const { ok, data } = await fetchJsonSafe(url);
      if (!ok) return { unitPrice: null, stock: null, error: "查价接口请求失败" };
      const dataObj = asRecord(data.data);
      const price =
        toNumberOrNull(data.price) ??
        toNumberOrNull(data.money) ??
        toNumberOrNull(data.shop_price) ??
        toNumberOrNull(dataObj.price);
      const stock =
        toNumberOrNull(data.count) ??
        toNumberOrNull(data.stock) ??
        toNumberOrNull(data.kucun) ??
        toNumberOrNull(dataObj.stock);
      return { unitPrice: price, stock, raw: data };
    } catch (err) {
      return {
        unitPrice: null,
        stock: null,
        error: err instanceof Error ? err.message : "查价超时",
      };
    }
  },

  async purchase(store, map, input) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const extra = asRecord(store.extraConfig);
    const customPath = typeof extra.purchasePath === "string" ? extra.purchasePath : "";
    const url = customPath
      ? `${base}${customPath.startsWith("/") ? "" : "/"}${customPath}`
      : `${base}/api.php?act=pay`;

    const payload: Record<string, string> = {
      act: "pay",
      tid: map.remoteProductId,
      num: String(input.quantity),
      inputvalue: input.contactEmail || input.orderNo,
      out_trade_no: input.orderNo,
      user: store.merchantId,
      key: store.apiKey,
    };
    if (map.remoteSkuId) payload.sku_id = map.remoteSkuId;
    payload.sign = buildAsciiMd5Sign(payload, store.apiKey);

    try {
      const { ok, data } = await fetchJsonSafe(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(payload).toString(),
      });
      if (!ok || Number(data.code ?? 0) < 0) {
        return {
          ok: false,
          error: typeof data.msg === "string" && data.msg ? data.msg : "上游彩虹接口下单失败",
          raw: data,
        };
      }
      const remoteOrderNo = String(
        data.orderid ?? data.trade_no ?? data.order_no ?? `RB-${input.orderNo}`
      );
      let cards = extractCardsFromPayload(data);
      if (cards.length < input.quantity && (data.orderid || data.trade_no)) {
        const orderQueryUrl = `${base}/api.php?act=order&id=${encodeURIComponent(remoteOrderNo)}&user=${encodeURIComponent(store.merchantId)}&key=${encodeURIComponent(store.apiKey)}`;
        const detail = await fetchJsonSafe(orderQueryUrl);
        cards = extractCardsFromPayload(detail.data);
      }
      if (cards.length < input.quantity) {
        return { ok: false, error: "上游下单成功但未返回足够卡密", raw: data };
      }
      const actualCost =
        toNumberOrNull(data.unit_price) ??
        toNumberOrNull(data.price) ??
        input.unitPrice;
      const balanceAfter = toNumberOrNull(data.rmb) ?? toNumberOrNull(data.balance) ?? undefined;
      return {
        ok: true,
        remoteOrderNo,
        unitCost: actualCost,
        cards,
        balanceAfter,
        raw: data,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "上游彩虹下单超时",
      };
    }
  },
};

const acgfakaAdapter: UpstreamProtocolAdapter = {
  async getBalance(store) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const payload: Record<string, string> = {
      merchant_id: store.merchantId,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    payload.sign = buildAsciiMd5Sign(payload, store.apiKey);

    try {
      const { ok, status, data } = await fetchJsonSafe(`${base}/api/merchant/balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!ok) return { ok: false, balance: null, message: `HTTP ${status}` };
      const dataObj = asRecord(data.data);
      const balance = toNumberOrNull(dataObj.balance) ?? toNumberOrNull(data.balance);
      if (balance === null) {
        return {
          ok: false,
          balance: null,
          message: typeof data.msg === "string" ? data.msg : "未获取到异次元账户余额",
        };
      }
      return { ok: true, balance };
    } catch (err) {
      return { ok: false, balance: null, message: err instanceof Error ? err.message : "连接超时" };
    }
  },

  async getQuote(store, map) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const payload: Record<string, string> = {
      merchant_id: store.merchantId,
      commodity_id: map.remoteProductId,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    if (map.remoteSkuId) payload.race = map.remoteSkuId;
    payload.sign = buildAsciiMd5Sign(payload, store.apiKey);

    try {
      const { ok, data } = await fetchJsonSafe(`${base}/api/merchant/commodity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!ok) return { unitPrice: null, stock: null, error: "异次元查价失败" };
      const dataObj = asRecord(data.data);
      const price = toNumberOrNull(dataObj.price) ?? toNumberOrNull(data.price);
      const stock = toNumberOrNull(dataObj.stock) ?? toNumberOrNull(dataObj.card_count);
      return { unitPrice: price, stock, raw: data };
    } catch (err) {
      return { unitPrice: null, stock: null, error: err instanceof Error ? err.message : "查价超时" };
    }
  },

  async purchase(store, map, input) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const payload: Record<string, string> = {
      merchant_id: store.merchantId,
      commodity_id: map.remoteProductId,
      num: String(input.quantity),
      out_trade_no: input.orderNo,
      contact: input.contactEmail || input.orderNo,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    if (map.remoteSkuId) payload.race = map.remoteSkuId;
    payload.sign = buildAsciiMd5Sign(payload, store.apiKey);

    try {
      const { ok, data } = await fetchJsonSafe(`${base}/api/merchant/trade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const dataObj = asRecord(data.data);
      const cards = extractCardsFromPayload(data);
      if (!ok || cards.length < input.quantity) {
        return {
          ok: false,
          error: typeof data.msg === "string" && data.msg ? data.msg : "异次元发卡下单失败或无卡密",
          raw: data,
        };
      }
      return {
        ok: true,
        remoteOrderNo: String(dataObj.trade_no ?? data.trade_no ?? `ACG-${input.orderNo}`),
        unitCost: toNumberOrNull(dataObj.unit_price) ?? input.unitPrice,
        cards,
        balanceAfter: toNumberOrNull(dataObj.balance) ?? undefined,
        raw: data,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "异次元请求超时" };
    }
  },
};

const genericJsonAdapter: UpstreamProtocolAdapter = {
  async getBalance(store) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    try {
      const { ok, status, data } = await fetchJsonSafe(`${base}/api/open/supplier/balance`, {
        headers: {
          Authorization: `Bearer ${store.apiKey}`,
          "X-Merchant-Id": store.merchantId,
        },
      });
      if (!ok) return { ok: false, balance: null, message: `HTTP ${status}` };
      const balance = toNumberOrNull(data.balance);
      if (balance === null) {
        return {
          ok: false,
          balance: null,
          message: typeof data.error === "string" ? data.error : "未返回 balance 字段",
        };
      }
      return { ok: true, balance };
    } catch (err) {
      return { ok: false, balance: null, message: err instanceof Error ? err.message : "连接超时" };
    }
  },

  async getQuote(store, map) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    const url =
      `${base}/api/open/supplier/quote?productId=${encodeURIComponent(map.remoteProductId)}` +
      (map.remoteSkuId ? `&skuId=${encodeURIComponent(map.remoteSkuId)}` : "");
    try {
      const { ok, data } = await fetchJsonSafe(url, {
        headers: {
          Authorization: `Bearer ${store.apiKey}`,
          "X-Merchant-Id": store.merchantId,
        },
      });
      if (!ok) return { unitPrice: null, stock: null, error: "JSON 查价接口失败" };
      return {
        unitPrice: toNumberOrNull(data.unitPrice ?? data.price),
        stock: toNumberOrNull(data.stock),
        raw: data,
      };
    } catch (err) {
      return { unitPrice: null, stock: null, error: err instanceof Error ? err.message : "查价超时" };
    }
  },

  async purchase(store, map, input) {
    const base = store.baseUrl.trim().replace(/\/+$/, "");
    try {
      const { ok, data } = await fetchJsonSafe(`${base}/api/open/supplier/purchase`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${store.apiKey}`,
          "X-Merchant-Id": store.merchantId,
        },
        body: JSON.stringify({
          orderNo: input.orderNo,
          productId: map.remoteProductId,
          skuId: map.remoteSkuId,
          quantity: input.quantity,
          maxUnitCost: Number(map.maxUnitCost),
          contactEmail: input.contactEmail,
        }),
      });
      const cards = extractCardsFromPayload(data);
      if (!ok || data.ok === false || cards.length < input.quantity) {
        return {
          ok: false,
          error: typeof data.error === "string" ? data.error : "JSON 上游下单失败",
          raw: data,
        };
      }
      return {
        ok: true,
        remoteOrderNo: String(data.remoteOrderNo ?? `JSON-${input.orderNo}`),
        unitCost: toNumberOrNull(data.unitCost ?? data.unitPrice) ?? input.unitPrice,
        cards,
        balanceAfter: toNumberOrNull(data.balanceAfter) ?? undefined,
        raw: data,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "JSON 上游请求超时" };
    }
  },
};

function readSandboxQuote(
  store: UpstreamStore,
  map: SkuSupplierMap
): { price: number; stock: number; failOnBuy: boolean; cardPrefix: string } {
  const extra = asRecord(store.extraConfig);
  const quotes = asRecord(extra.mockQuotes);
  const entry = asRecord(quotes[map.remoteProductId]);
  const fallbackPrice =
    (map.fallbackCost !== null ? Number(map.fallbackCost) : null) ??
    (map.cachedPrice !== null ? Number(map.cachedPrice) : null) ??
    Number(map.maxUnitCost);
  return {
    price: toNumberOrNull(entry.price) ?? fallbackPrice,
    stock: toNumberOrNull(entry.stock) ?? 20,
    failOnBuy: Boolean(entry.failOnBuy),
    cardPrefix:
      typeof entry.cardPrefix === "string" && entry.cardPrefix
        ? entry.cardPrefix
        : store.merchantId || "SANDBOX",
  };
}

const sandboxAdapter: UpstreamProtocolAdapter = {
  async getBalance(store) {
    const extra = asRecord(store.extraConfig);
    const bal =
      (store.cachedBalance !== null ? Number(store.cachedBalance) : null) ??
      toNumberOrNull(extra.mockBalance) ??
      500;
    return { ok: true, balance: bal };
  },

  async getQuote(store, map) {
    const q = readSandboxQuote(store, map);
    return {
      unitPrice: q.price,
      stock: q.stock,
      raw: { sandbox: true, ...q },
    };
  },

  async purchase(store, map, input) {
    const q = readSandboxQuote(store, map);
    if (q.failOnBuy) {
      return {
        ok: false,
        error: `沙盒店「${store.name}」模拟下单失败，触发故障自动切换`,
        raw: { sandbox: true, failOnBuy: true },
      };
    }
    if (q.stock < input.quantity) {
      return {
        ok: false,
        error: `沙盒店「${store.name}」库存不足`,
        raw: { sandbox: true, stock: q.stock },
      };
    }
    const bal =
      (store.cachedBalance !== null ? Number(store.cachedBalance) : null) ??
      toNumberOrNull(asRecord(store.extraConfig).mockBalance) ??
      500;
    const total = q.price * input.quantity;
    if (bal < total) {
      return { ok: false, error: `沙盒店「${store.name}」余额不足` };
    }
    const cards = Array.from({ length: input.quantity }, (_, i) => {
      const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
      return `${q.cardPrefix}-${input.orderNo.slice(-4)}-${i + 1}-${rand}`;
    });
    return {
      ok: true,
      remoteOrderNo: `SBX-${store.id.slice(-4).toUpperCase()}-${input.orderNo}`,
      unitCost: q.price,
      cards,
      balanceAfter: Math.max(0, Number((bal - total).toFixed(2))),
      raw: { sandbox: true, unitPrice: q.price, count: cards.length },
    };
  },
};

function getAdapter(type: string): UpstreamProtocolAdapter {
  switch (type) {
    case "rainbow":
      return rainbowAdapter;
    case "acgfaka":
      return acgfakaAdapter;
    case "sandbox":
      return sandboxAdapter;
    case "generic_json":
    default:
      return genericJsonAdapter;
  }
}

export async function syncStoreBalance(
  storeId: string
): Promise<{ ok: boolean; balance: number | null; message: string }> {
  const store = await prisma.upstreamStore.findUnique({ where: { id: storeId } });
  if (!store) {
    return { ok: false, balance: null, message: "上游店铺不存在" };
  }
  const adapter = getAdapter(store.adapterType);
  const res = await adapter.getBalance(store);
  if (!res.ok || res.balance === null) {
    return {
      ok: false,
      balance: null,
      message: `同步「${store.name}」余额失败：${res.message || "请检查接口地址与密钥"}`,
    };
  }

  await prisma.upstreamStore.update({
    where: { id: store.id },
    data: {
      cachedBalance: new Prisma.Decimal(res.balance.toFixed(2)),
      balanceUpdatedAt: new Date(),
    },
  });

  if (res.balance < Number(store.lowBalanceThreshold)) {
    await notifyAdmins("上游货源店铺余额预警", [
      `店铺：${store.name}`,
      `当前余额：¥${res.balance.toFixed(2)}`,
      `预警阈值：¥${Number(store.lowBalanceThreshold).toFixed(2)}`,
    ]).catch(() => {});
  }

  return {
    ok: true,
    balance: res.balance,
    message: `「${store.name}」测通成功 · 可用余额：¥${res.balance.toFixed(2)}`,
  };
}

export interface ProbedCandidate {
  mapId: string;
  storeId: string;
  storeName: string;
  adapterType: string;
  remoteProductId: string;
  priority: number;
  unitPrice: number | null;
  stock: number | null;
  balance: number | null;
  maxUnitCost: number;
  eligible: boolean;
  isWinner: boolean;
  skipReason: string | null;
}

interface EvaluatedCandidate {
  map: SkuSupplierMap & { store: UpstreamStore };
  unitPrice: number | null;
  stock: number | null;
  balance: number | null;
  eligible: boolean;
  skipReason: string | null;
}

async function evaluateCandidates(
  maps: Array<SkuSupplierMap & { store: UpstreamStore }>,
  quantity: number
): Promise<EvaluatedCandidate[]> {
  const now = new Date();
  const rows = await Promise.all(
    maps.map(async (map): Promise<EvaluatedCandidate> => {
      const adapter = getAdapter(map.store.adapterType);
      const [quoteRes, balRes] = await Promise.all([
        adapter.getQuote(map.store, map),
        adapter.getBalance(map.store),
      ]);

      const effectivePrice =
        quoteRes.unitPrice ??
        (map.fallbackCost !== null ? Number(map.fallbackCost) : null) ??
        (map.cachedPrice !== null ? Number(map.cachedPrice) : null);

      const effectiveBalance =
        balRes.balance ??
        (map.store.cachedBalance !== null ? Number(map.store.cachedBalance) : null);

      await prisma.$transaction([
        prisma.skuSupplierMap.update({
          where: { id: map.id },
          data: {
            cachedPrice:
              effectivePrice !== null ? new Prisma.Decimal(effectivePrice.toFixed(2)) : undefined,
            cachedStock: quoteRes.stock !== null ? Math.trunc(quoteRes.stock) : undefined,
            quoteUpdatedAt: now,
          },
        }),
        ...(balRes.balance !== null
          ? [
              prisma.upstreamStore.update({
                where: { id: map.store.id },
                data: {
                  cachedBalance: new Prisma.Decimal(balRes.balance.toFixed(2)),
                  balanceUpdatedAt: now,
                },
              }),
            ]
          : []),
      ]).catch(() => {});

      let skipReason: string | null = null;
      const maxCost = Number(map.maxUnitCost);
      if (effectivePrice === null || effectivePrice <= 0) {
        skipReason = quoteRes.error || "未获取到有效报价，且未填写兜底成本";
      } else if (quoteRes.stock !== null && quoteRes.stock < quantity) {
        skipReason = `上游库存不足（剩余 ${quoteRes.stock}，需要 ${quantity}）`;
      } else if (effectivePrice > maxCost) {
        skipReason = `防倒挂熔断：报价 ¥${effectivePrice.toFixed(2)} > 成本红线 ¥${maxCost.toFixed(2)}`;
      } else if (effectiveBalance !== null && effectiveBalance < effectivePrice * quantity) {
        skipReason = `店铺余额不足（余 ¥${effectiveBalance.toFixed(2)}，需 ¥${(
          effectivePrice * quantity
        ).toFixed(2)}）`;
      }

      return {
        map,
        unitPrice: effectivePrice,
        stock: quoteRes.stock,
        balance: effectiveBalance,
        eligible: skipReason === null,
        skipReason,
      };
    })
  );

  return rows.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    const pa = a.unitPrice ?? Number.MAX_SAFE_INTEGER;
    const pb = b.unitPrice ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return a.map.store.priority - b.map.store.priority;
  });
}

export async function probeSkuQuotes(skuId: string, quantity = 1): Promise<ProbedCandidate[]> {
  const maps = await prisma.skuSupplierMap.findMany({
    where: {
      skuId,
      status: "ACTIVE",
      store: { status: "ACTIVE" },
    },
    include: { store: true },
  });

  if (maps.length === 0) return [];
  const evaluated = await evaluateCandidates(maps, quantity);
  let winnerAssigned = false;

  return evaluated.map((row) => {
    const isWinner = row.eligible && !winnerAssigned;
    if (isWinner) winnerAssigned = true;
    return {
      mapId: row.map.id,
      storeId: row.map.store.id,
      storeName: row.map.store.name,
      adapterType: row.map.store.adapterType,
      remoteProductId: row.map.remoteProductId,
      priority: row.map.store.priority,
      unitPrice: row.unitPrice,
      stock: row.stock,
      balance: row.balance,
      maxUnitCost: Number(row.map.maxUnitCost),
      eligible: row.eligible,
      isWinner,
      skipReason: row.skipReason,
    };
  });
}

export async function fulfillViaSmartUpstream(
  orderId: string
): Promise<{ ok: boolean; order: Order; reason?: string }> {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status === "COMPLETED") {
    return { ok: true, order };
  }

  const maps = await prisma.skuSupplierMap.findMany({
    where: {
      skuId: order.skuId,
      status: "ACTIVE",
      store: { status: "ACTIVE" },
    },
    include: { store: true },
  });

  if (maps.length === 0) {
    return { ok: false, order, reason: "未配置可用上游货源映射" };
  }

  const evaluated = await evaluateCandidates(maps, order.quantity);
  const eligible = evaluated.filter((c) => c.eligible && c.unitPrice !== null);
  const skipped = evaluated.filter((c) => !c.eligible);

  const saleAmountNum = Number(order.totalAmount);
  const affSettings = await getSetting("affiliate");
  const failureNotes: string[] = [];

  for (const cand of eligible) {
    const unitPrice = cand.unitPrice!;
    const adapter = getAdapter(cand.map.store.adapterType);
    const res = await adapter.purchase(cand.map.store, cand.map, {
      orderNo: order.orderNo,
      quantity: order.quantity,
      unitPrice,
      contactEmail: order.guestEmail ?? undefined,
    });

    if (res.ok && res.cards.length >= order.quantity) {
      const actualUnitCost = res.unitCost;
      const totalCost = actualUnitCost * order.quantity;
      const profit = saleAmountNum - totalCost;
      const now = new Date();

      const completedOrder = await prisma.$transaction(async (tx) => {
        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            status: "COMPLETED",
            deliveryContent: res.cards.slice(0, order.quantity).join("\n"),
            supplierOrderId: res.remoteOrderNo,
            supplierStatus: `upstream:${cand.map.store.name}`,
            needsAttention: false,
            completedAt: now,
          },
        });

        await tx.upstreamOrderLog.create({
          data: {
            orderId: order.id,
            storeId: cand.map.store.id,
            mappingId: cand.map.id,
            remoteOrderNo: res.remoteOrderNo,
            quantity: order.quantity,
            unitCost: new Prisma.Decimal(actualUnitCost.toFixed(2)),
            totalCost: new Prisma.Decimal(totalCost.toFixed(2)),
            saleAmount: new Prisma.Decimal(saleAmountNum.toFixed(2)),
            profit: new Prisma.Decimal(profit.toFixed(2)),
            status: "SUCCESS",
            rawResponse: res.raw !== undefined ? (res.raw as Prisma.InputJsonValue) : undefined,
          },
        });

        if (res.balanceAfter !== undefined) {
          await tx.upstreamStore.update({
            where: { id: cand.map.store.id },
            data: {
              cachedBalance: new Prisma.Decimal(res.balanceAfter.toFixed(2)),
              balanceUpdatedAt: now,
            },
          });
        }

        await createCommissionForCompletedOrder(tx, updated.id, affSettings);
        return updated;
      });

      if (
        res.balanceAfter !== undefined &&
        res.balanceAfter < Number(cand.map.store.lowBalanceThreshold)
      ) {
        await notifyAdmins("上游货源店铺余额预警", [
          `店铺：${cand.map.store.name}`,
          `成交后余额：¥${res.balanceAfter.toFixed(2)}`,
          `低于预警阈值：¥${Number(cand.map.store.lowBalanceThreshold).toFixed(2)}`,
        ]).catch(() => {});
      }

      await sendOrderDeliveryEmail(completedOrder.id).catch(() => {});
      return { ok: true, order: completedOrder };
    }

    const errMsg = res.ok ? "上游返回卡密数量不足" : res.error;
    failureNotes.push(`${cand.map.store.name}: ${errMsg}`);
    await prisma.upstreamOrderLog.create({
      data: {
        orderId: order.id,
        storeId: cand.map.store.id,
        mappingId: cand.map.id,
        quantity: order.quantity,
        unitCost: new Prisma.Decimal(unitPrice.toFixed(2)),
        totalCost: new Prisma.Decimal(0),
        saleAmount: new Prisma.Decimal(saleAmountNum.toFixed(2)),
        profit: new Prisma.Decimal(0),
        status: "FAILED",
        errorMessage: errMsg,
        rawResponse: !res.ok && res.raw !== undefined ? (res.raw as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  for (const s of skipped) {
    failureNotes.push(`${s.map.store.name}: ${s.skipReason ?? "跳过"}`);
    await prisma.upstreamOrderLog.create({
      data: {
        orderId: order.id,
        storeId: s.map.store.id,
        mappingId: s.map.id,
        quantity: order.quantity,
        unitCost: new Prisma.Decimal((s.unitPrice ?? 0).toFixed(2)),
        totalCost: new Prisma.Decimal(0),
        saleAmount: new Prisma.Decimal(saleAmountNum.toFixed(2)),
        profit: new Prisma.Decimal(0),
        status: "SKIPPED",
        errorMessage: s.skipReason ?? "不可用",
      },
    });
  }

  const summary = failureNotes.join(" | ").slice(0, 190) || "暂无满足条件的上游货源";
  const nextRetry = order.retryCount + 1;
  const attention = eligible.length === 0 || nextRetry >= 2;
  const pendingOrder = await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "PROCESSING",
      needsAttention: attention,
      supplierStatus: summary,
    },
  });

  if (attention) {
    await notifyAdmins("多店比价自动进货需人工处理", [
      `订单号：${order.orderNo}`,
      `原因：${summary}`,
    ]).catch(() => {});
  }

  return { ok: false, order: pendingOrder, reason: summary };
}
