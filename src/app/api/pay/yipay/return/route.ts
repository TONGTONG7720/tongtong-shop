import { NextRequest, NextResponse } from "next/server";
import { markPaid } from "@/server/orders";
import { verifyYipaySign } from "@/server/payments/yipay";
import { getSetting } from "@/server/settings";

export async function GET(req: NextRequest) {
  const params: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    params[k] = v;
  });

  const orderNo = params.out_trade_no;

  try {
    const yipay = await getSetting("yipay");
    if (
      yipay.enabled &&
      yipay.pid &&
      yipay.key &&
      params.pid === yipay.pid &&
      verifyYipaySign(params, yipay.key) &&
      params.trade_status === "TRADE_SUCCESS" &&
      orderNo &&
      params.trade_no &&
      params.money
    ) {
      await markPaid({
        orderNo,
        tradeNo: params.trade_no,
        channel: params.type || "yipay",
        amount: params.money,
        raw: params,
      });
    }
  } catch (err) {
    console.error("[Yipay Return Error]", err);
  }

  const dest = orderNo ? `/orders/${encodeURIComponent(orderNo)}` : "/query";
  return NextResponse.redirect(new URL(dest, req.url));
}
