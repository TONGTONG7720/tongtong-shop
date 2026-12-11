import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { markPaid } from "@/server/orders";
import {
  parseQrNotificationPayload,
  releaseQrAmountLock,
  verifyQrWebhookAuth,
} from "@/server/payments/qrpay";
import { checkRateLimit } from "@/server/ratelimit";
import { getSetting } from "@/server/settings";

async function extractWebhookPayload(req: NextRequest): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    out[key] = value;
  });

  if (req.method !== "GET") {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      const json = await req.json().catch(() => null);
      if (json && typeof json === "object" && !Array.isArray(json)) {
        Object.assign(out, json as Record<string, unknown>);
      }
    } else if (ct.includes("application/x-www-form-urlencoded")) {
      const txt = await req.text().catch(() => "");
      if (txt) {
        new URLSearchParams(txt).forEach((value, key) => {
          out[key] = value;
        });
      }
    } else {
      const rawText = await req.text().catch(() => "");
      if (rawText.trim().startsWith("{")) {
        try {
          const parsed = JSON.parse(rawText) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            Object.assign(out, parsed as Record<string, unknown>);
          }
        } catch {
          if (rawText.trim()) out.text = rawText.trim();
        }
      } else if (rawText.trim()) {
        out.text = rawText.trim();
      }
    }
  }

  return out;
}

async function handleWebhook(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`qr_webhook:${ip}`, 60, 60);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: "请求过于频繁" }, { status: 429 });
  }

  const qrPay = await getSetting("qrPay");
  if (!qrPay.enabled || !qrPay.webhookEnabled || qrPay.webhookSecret.trim().length < 12) {
    return NextResponse.json(
      { ok: false, error: "自动通知回调尚未开启或未配置密钥" },
      { status: 403 }
    );
  }

  const rawPayload = await extractWebhookPayload(req);
  const bearer = req.headers.get("authorization");
  const headerSecret =
    req.headers.get("x-webhook-secret") ??
    (bearer && /^Bearer\s+/i.test(bearer) ? bearer.replace(/^Bearer\s+/i, "").trim() : null);
  const bodySecret =
    typeof rawPayload.secret === "string"
      ? rawPayload.secret
      : typeof rawPayload.token === "string"
        ? rawPayload.token
        : typeof rawPayload.key === "string"
          ? rawPayload.key
          : null;

  const sign = typeof rawPayload.sign === "string" ? rawPayload.sign : null;
  const typeStr = String(rawPayload.type ?? "");
  const priceStr = String(rawPayload.price ?? rawPayload.reallyPrice ?? rawPayload.amount ?? "");
  const payIdStr = String(rawPayload.payId ?? "");
  const paramStr = String(rawPayload.param ?? "");

  const authOk = verifyQrWebhookAuth({
    secret: qrPay.webhookSecret,
    headerSecret,
    bodySecret,
    sign,
    signCandidates: [
      `${payIdStr}${paramStr}${typeStr}${priceStr}${qrPay.webhookSecret}`,
      `${typeStr}${priceStr}${qrPay.webhookSecret}`,
    ],
  });

  if (!authOk) {
    return NextResponse.json({ ok: false, error: "Webhook 密钥或签名校验失败" }, { status: 401 });
  }

  const parsed = parseQrNotificationPayload(rawPayload);
  if (!parsed.channel || !parsed.amountCents || !parsed.amountStr) {
    return NextResponse.json({
      ok: true,
      matched: false,
      reason: parsed.rejectedReason ?? "UNRECOGNIZED_NOTIFICATION",
    });
  }

  const pendingOrders = await prisma.order.findMany({
    where: {
      status: "PENDING",
      payChannel: parsed.channel,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const matchedOrders = pendingOrders.filter((o) => {
    const snap = o.productSnapshot as Record<string, unknown> | null;
    const expectedCents =
      snap && typeof snap.qrPayAmountCents === "number" && Number.isFinite(snap.qrPayAmountCents)
        ? Math.round(snap.qrPayAmountCents)
        : Math.round(Number(o.totalAmount) * 100);
    return expectedCents === parsed.amountCents;
  });

  if (matchedOrders.length === 0) {
    return NextResponse.json({
      ok: true,
      matched: false,
      channel: parsed.channel,
      amount: parsed.amountStr,
      message: "未匹配到对应金额的待支付订单",
    });
  }

  if (matchedOrders.length > 1) {
    await prisma.order.updateMany({
      where: { id: { in: matchedOrders.map((m) => m.id) } },
      data: { needsAttention: true },
    });
    return NextResponse.json(
      {
        ok: false,
        error: "存在多笔同金额待支付订单，已转后台人工核验",
      },
      { status: 409 }
    );
  }

  const matched = matchedOrders[0];
  const tradeNo = parsed.tradeNo || `qr_${parsed.channel}_${matched.orderNo}_${parsed.amountCents}`;

  await markPaid({
    orderNo: matched.orderNo,
    tradeNo,
    channel: parsed.channel,
    amount: matched.totalAmount,
    raw: {
      source: "qr_webhook",
      receivedAmount: parsed.amountStr,
      payload: rawPayload,
    },
  });

  await releaseQrAmountLock(matched.productSnapshot as Record<string, unknown> | null);

  return NextResponse.json({
    ok: true,
    matched: true,
    orderNo: matched.orderNo,
    channel: parsed.channel,
    amount: parsed.amountStr,
  });
}

export async function POST(req: NextRequest) {
  return handleWebhook(req);
}

export async function GET(req: NextRequest) {
  return handleWebhook(req);
}
