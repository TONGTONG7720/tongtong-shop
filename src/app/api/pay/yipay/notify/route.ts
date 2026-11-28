import { NextRequest, NextResponse } from "next/server";
import { markPaid } from "@/server/orders";
import { verifyYipaySign } from "@/server/payments/yipay";
import { getSetting } from "@/server/settings";

async function extractParams(req: NextRequest): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    out[k] = v;
  });

  if (req.method === "POST") {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const json = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      for (const [k, v] of Object.entries(json)) {
        if (v !== undefined && v !== null) out[k] = String(v);
      }
    } else {
      const text = await req.text().catch(() => "");
      const form = new URLSearchParams(text);
      form.forEach((v, k) => {
        out[k] = v;
      });
    }
  }
  return out;
}

async function handleNotify(req: NextRequest) {
  try {
    const params = await extractParams(req);
    const yipay = await getSetting("yipay");

    if (!yipay.enabled || !yipay.key || !yipay.pid) {
      return new NextResponse("fail: not configured", { status: 400 });
    }

    if (params.pid !== yipay.pid) {
      return new NextResponse("fail: invalid pid", { status: 400 });
    }

    if (!verifyYipaySign(params, yipay.key)) {
      return new NextResponse("fail: invalid sign", { status: 400 });
    }

    if (params.trade_status !== "TRADE_SUCCESS") {
      return new NextResponse("success", { status: 200 });
    }

    const orderNo = params.out_trade_no;
    const tradeNo = params.trade_no;
    const money = params.money;

    if (!orderNo || !tradeNo || !money) {
      return new NextResponse("fail: missing fields", { status: 400 });
    }

    await markPaid({
      orderNo,
      tradeNo,
      channel: params.type || "yipay",
      amount: money,
      raw: params,
    });

    return new NextResponse("success", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    console.error("[Yipay Notify Error]", err);
    return new NextResponse("fail", { status: 400 });
  }
}

export async function GET(req: NextRequest) {
  return handleNotify(req);
}

export async function POST(req: NextRequest) {
  return handleNotify(req);
}
