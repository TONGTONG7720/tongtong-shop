import crypto from "crypto";
import { Prisma, prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import type { QrPaySettings } from "@/server/settings";

export type QrPayChannel = "alipay" | "wxpay";

const QR_LOCK_PREFIX = "ai_shop:qr_amt:";

function getQrLockKey(channel: QrPayChannel, amountCents: number): string {
  return `${QR_LOCK_PREFIX}${channel}:${amountCents}`;
}

export function isValidQrUrl(raw: string | undefined): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("/api/assets/qr/") ||
    trimmed.startsWith("/uploads/") ||
    /^https?:\/\//i.test(trimmed)
  );
}

export function getAvailableQrChannels(cfg: QrPaySettings): {
  alipay: boolean;
  wxpay: boolean;
} {
  return {
    alipay: Boolean(cfg.enabled && cfg.alipayEnabled && isValidQrUrl(cfg.alipayQrUrl)),
    wxpay: Boolean(cfg.enabled && cfg.wxpayEnabled && isValidQrUrl(cfg.wxpayQrUrl)),
  };
}

/**
 * Allocates a collision-free CNY amount (prefers 0 offset first, then ±1..maxOffset cents)
 * locked per channel via MySQL PENDING orders + Redis NX TTL lock.
 */
export async function allocateUniqueQrAmount(params: {
  channel: QrPayChannel;
  totalCny: Prisma.Decimal | number | string;
  offsetMode: "sub" | "add";
  maxOffsetCents: number;
  ttlSeconds: number;
}): Promise<{
  qrPayChannel: QrPayChannel;
  qrPayAmount: string;
  qrPayAmountCents: number;
  qrPayOffsetCents: number;
}> {
  const baseCents = Math.max(1, Math.round(Number(params.totalCny) * 100));
  const maxOffset = Math.min(99, Math.max(5, Math.floor(params.maxOffsetCents || 20)));

  const pendingOrders = await prisma.order.findMany({
    where: {
      status: "PENDING",
      payChannel: params.channel,
      expiresAt: { gt: new Date() },
    },
    select: { totalAmount: true, productSnapshot: true },
  });

  const usedCents = new Set<number>();
  for (const row of pendingOrders) {
    const snap = row.productSnapshot as Record<string, unknown> | null;
    if (snap && typeof snap.qrPayAmountCents === "number" && Number.isFinite(snap.qrPayAmountCents)) {
      usedCents.add(Math.round(snap.qrPayAmountCents));
    } else {
      usedCents.add(Math.round(Number(row.totalAmount) * 100));
    }
  }

  const offsets: number[] = [0];
  if (params.offsetMode === "add") {
    for (let i = 1; i <= maxOffset; i++) offsets.push(i);
    for (let i = 1; i <= maxOffset; i++) offsets.push(-i);
  } else {
    for (let i = 1; i <= maxOffset; i++) offsets.push(-i);
    for (let i = 1; i <= maxOffset; i++) offsets.push(i);
  }

  for (const offset of offsets) {
    const candidateCents = baseCents + offset;
    if (candidateCents < 1 || usedCents.has(candidateCents)) continue;

    const lockKey = getQrLockKey(params.channel, candidateCents);
    const locked = await redis
      .set(lockKey, "1", "EX", Math.max(120, params.ttlSeconds), "NX")
      .then((res) => res === "OK")
      .catch(() => true);

    if (locked) {
      return {
        qrPayChannel: params.channel,
        qrPayAmount: (candidateCents / 100).toFixed(2),
        qrPayAmountCents: candidateCents,
        qrPayOffsetCents: offset,
      };
    }
  }

  throw new Error("当前收款码通道并发订单过多，请 1 分钟后再试");
}

export async function releaseQrAmountLock(
  snapshot: Record<string, unknown> | null | undefined
): Promise<void> {
  if (!snapshot) return;
  const channel = snapshot.qrPayChannel;
  const cents = snapshot.qrPayAmountCents;
  if ((channel !== "alipay" && channel !== "wxpay") || typeof cents !== "number") return;

  await redis.del(getQrLockKey(channel, Math.round(cents))).catch(() => {});
}

function safeTimingEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Verifies webhook requests using either shared secret header/param (timing-safe)
 * or V免签-compatible MD5 signature.
 */
export function verifyQrWebhookAuth(params: {
  secret: string;
  headerSecret?: string | null;
  bodySecret?: string | null;
  sign?: string | null;
  signCandidates?: string[];
}): boolean {
  const secret = params.secret.trim();
  if (secret.length < 12) return false;

  const provided = (params.headerSecret ?? params.bodySecret ?? "").trim();
  if (provided) {
    return safeTimingEqual(provided, secret);
  }

  const sign = (params.sign ?? "").trim().toLowerCase();
  if (sign && params.signCandidates && params.signCandidates.length > 0) {
    for (const candidateRaw of params.signCandidates) {
      const expected = crypto.createHash("md5").update(candidateRaw).digest("hex").toLowerCase();
      if (safeTimingEqual(sign, expected)) return true;
    }
  }

  return false;
}

function detectChannel(raw: Record<string, unknown>, joinedText: string): QrPayChannel | null {
  const explicit = [raw.channel, raw.type, raw.app, raw.packageName, raw.pkg]
    .filter((v) => v !== undefined && v !== null)
    .map((v) => String(v).trim().toLowerCase());

  for (const val of explicit) {
    if (
      val === "alipay" ||
      val === "1" ||
      val.includes("alipay") ||
      val.includes("支付宝")
    ) {
      return "alipay";
    }
    if (
      val === "wxpay" ||
      val === "wechat" ||
      val === "wx" ||
      val === "2" ||
      val.includes("tencent.mm") ||
      val.includes("微信")
    ) {
      return "wxpay";
    }
  }

  if (/支付宝|Alipay/i.test(joinedText)) return "alipay";
  if (/微信|WeChat/i.test(joinedText)) return "wxpay";
  return null;
}

/**
 * Parses either structured payment callback payloads or raw Android receipt notification text.
 */
export function parseQrNotificationPayload(raw: Record<string, unknown>): {
  channel: QrPayChannel | null;
  amountCents: number | null;
  amountStr: string | null;
  tradeNo?: string;
  rejectedReason?: string;
} {
  const textParts = [raw.title, raw.content, raw.msg, raw.text, raw.body]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((s) => s.trim());
  const joinedText = textParts.join(" ").replace(/\[\d+条\]/g, " ").trim();

  const channel = detectChannel(raw, joinedText);
  const tradeNo =
    typeof raw.tradeNo === "string" && raw.tradeNo.trim()
      ? raw.tradeNo.trim().slice(0, 64)
      : typeof raw.trade_no === "string" && raw.trade_no.trim()
        ? raw.trade_no.trim().slice(0, 64)
        : undefined;

  const isOutgoingText =
    joinedText.length > 0 &&
    /(?:付款|支出|转出|消费|退款|提现|向他人转账|发出红包)/.test(joinedText) &&
    !/(?:收款|到账|收钱|向你付|向您付)/.test(joinedText);
  if (isOutgoingText) {
    return { channel, amountCents: null, amountStr: null, rejectedReason: "NON_INCOME_NOTIFICATION" };
  }

  const rawExplicit = raw.amount ?? raw.reallyPrice ?? raw.price ?? raw.money;
  if (rawExplicit !== undefined && rawExplicit !== null && String(rawExplicit).trim() !== "") {
    const cleaned = String(rawExplicit).replace(/[¥￥,\s元]/g, "");
    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0) {
      const cents = Math.round(num * 100);
      if (cents >= 1) {
        return {
          channel,
          amountCents: cents,
          amountStr: (cents / 100).toFixed(2),
          ...(tradeNo ? { tradeNo } : {}),
        };
      }
    }
  }

  if (joinedText) {
    const patterns = [
      /(?:收款|到账|收钱|向你付款?|向您付款?)\s*(?:人民币|RMB|CNY|[¥￥])?\s*(\d+(?:\.\d{1,2})?)\s*元?/i,
      /[¥￥]\s*(\d+(?:\.\d{1,2})?)/,
      /(\d+(?:\.\d{1,2})?)\s*元/,
    ];
    for (const re of patterns) {
      const m = joinedText.match(re);
      if (m?.[1]) {
        const num = Number(m[1]);
        if (Number.isFinite(num) && num > 0) {
          const cents = Math.round(num * 100);
          if (cents >= 1) {
            return {
              channel,
              amountCents: cents,
              amountStr: (cents / 100).toFixed(2),
              ...(tradeNo ? { tradeNo } : {}),
            };
          }
        }
      }
    }
  }

  return {
    channel,
    amountCents: null,
    amountStr: null,
    ...(tradeNo ? { tradeNo } : {}),
    rejectedReason: channel ? "AMOUNT_NOT_FOUND" : "CHANNEL_NOT_FOUND",
  };
}

export function testQrPayConfig(cfg: Partial<QrPaySettings>): {
  ok: boolean;
  message: string;
} {
  if (!cfg.enabled) {
    return { ok: false, message: "自有收款码总开关未启用" };
  }
  const hasAlipay = Boolean(cfg.alipayEnabled && isValidQrUrl(cfg.alipayQrUrl));
  const hasWxpay = Boolean(cfg.wxpayEnabled && isValidQrUrl(cfg.wxpayQrUrl));

  if (cfg.alipayEnabled && !isValidQrUrl(cfg.alipayQrUrl)) {
    return { ok: false, message: "已开启支付宝收款，但尚未上传支付宝经营码图片" };
  }
  if (cfg.wxpayEnabled && !isValidQrUrl(cfg.wxpayQrUrl)) {
    return { ok: false, message: "已开启微信支付收款，但尚未上传微信经营码图片" };
  }
  if (!hasAlipay && !hasWxpay) {
    return { ok: false, message: "请至少启用并上传一个经营码（支付宝或微信）" };
  }

  if (cfg.webhookEnabled) {
    const secret = (cfg.webhookSecret ?? "").trim();
    if (secret.length < 12) {
      return {
        ok: false,
        message: "已开启自动回调通知，但 Webhook 通讯密钥不足 12 位（请生成随机密钥）",
      };
    }
  }

  const activeLabels = [
    hasAlipay ? "支付宝经营码" : null,
    hasWxpay ? "微信经营码" : null,
  ].filter(Boolean);
  const modeText =
    cfg.webhookEnabled
      ? "手机通知自动回调已开启 + 后台一键确认兜底"
      : "当前为后台手动一键确认模式（可随时开启手机通知自动回调）";

  return {
    ok: true,
    message: `校验通过！已启用 ${activeLabels.join(" + ")}，0% 平台抽成（${modeText}）`,
  };
}
