import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request";
import { buildYipaySubmitUrl } from "@/server/payments/yipay";
import { checkRateLimit } from "@/server/ratelimit";
import { getSetting } from "@/server/settings";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orderNo: string }> }
) {
  const rl = await checkRateLimit(`pay:start:${getClientIp(req)}`, 30, 300);
  if (!rl.allowed) {
    return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }

  const { orderNo } = await params;
  const order = await prisma.order.findUnique({ where: { orderNo } });
  if (!order || order.status !== "PENDING") {
    return new NextResponse("Order not found or not pending", { status: 404 });
  }

  const yipay = await getSetting("yipay");
  if (!yipay.enabled || !yipay.gatewayUrl || !yipay.pid || !yipay.key) {
    return new NextResponse("Yipay not configured", { status: 400 });
  }

  const origin = process.env.APP_URL ?? req.nextUrl.origin;
  const snapshot = (order.productSnapshot as { productName?: string; skuName?: string }) ?? {};
  const title = `${snapshot.productName ?? "AI Member"} ${snapshot.skuName ?? ""}`.trim();
  const payType = order.payChannel === "wxpay" ? "wxpay" : "alipay";

  const { actionUrl, fields } = buildYipaySubmitUrl({
    orderNo: order.orderNo,
    name: title,
    money: order.totalAmount.toFixed(2),
    type: payType,
    appUrl: origin,
    config: yipay,
  });

  const inputs = Object.entries(fields)
    .map(
      ([k, v]) =>
        `<input type="hidden" name="${escapeAttr(k)}" value="${escapeAttr(v)}" />`
    )
    .join("\n");

  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>正在跳转支付...</title></head>
  <body style="background:#0a0a0c;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
    <form id="payForm" action="${escapeAttr(actionUrl)}" method="POST">
      ${inputs}
      <p>正在跳转至支付网关，请稍候...</p>
      <noscript><button type="submit">点击继续支付</button></noscript>
    </form>
    <script>document.getElementById('payForm').submit();</script>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function escapeAttr(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
