import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import {
  AFF_COOKIE_NAME,
  getCurrentUser,
  ORDER_ACCESS_COOKIE_PREFIX,
  signOrderAccessToken,
} from "@/server/auth";
import { createOrder } from "@/server/orders";
import { getAvailableCryptoChannels } from "@/server/payments/crypto";
import { getAvailableQrChannels } from "@/server/payments/qrpay";
import { checkRateLimit, verifyTurnstile } from "@/server/ratelimit";
import { getSetting, isMockPayAvailable } from "@/server/settings";

const schema = z.object({
  skuId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  payChannel: z.enum(["alipay", "wxpay", "usdt_trc20", "usdt_bep20", "mock"]),
  couponCode: z.string().optional().nullable(),
  formData: z.record(z.string(), z.string()).optional().nullable(),
  guestEmail: z.string().optional().nullable(),
  queryPassword: z.string().optional().nullable(),
  renewSeatId: z.string().optional().nullable(),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`order:create:${ip}`, 20, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "下单过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const user = await getCurrentUser();

    if (!user) {
      const tsOk = await verifyTurnstile(body.turnstileToken, ip);
      if (!tsOk) {
        return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
      }
    }

    const mockPay = await getSetting("mockPay");
    const qrPay = await getSetting("qrPay");
    const qrChannels = getAvailableQrChannels(qrPay);
    const cryptoPay = await getSetting("cryptoPay");
    const cryptoChannels = getAvailableCryptoChannels(cryptoPay);

    if (body.payChannel === "mock") {
      if (!isMockPayAvailable(mockPay)) {
        return NextResponse.json({ error: "模拟支付通道未开启" }, { status: 400 });
      }
    } else if (body.payChannel === "usdt_trc20") {
      if (!cryptoChannels.usdtTrc20) {
        return NextResponse.json({ error: "USDT-TRC20 通道尚未配置或未开启" }, { status: 400 });
      }
    } else if (body.payChannel === "usdt_bep20") {
      if (!cryptoChannels.usdtBep20) {
        return NextResponse.json({ error: "USDT-BEP20 通道尚未配置或未开启" }, { status: 400 });
      }
    } else {
      if (!qrPay.enabled) {
        return NextResponse.json({ error: "自有收款码通道尚未开启" }, { status: 400 });
      }
      if (body.payChannel === "alipay" && !qrChannels.alipay) {
        return NextResponse.json({ error: "支付宝经营码尚未上传或未开启" }, { status: 400 });
      }
      if (body.payChannel === "wxpay" && !qrChannels.wxpay) {
        return NextResponse.json({ error: "微信经营码尚未上传或未开启" }, { status: 400 });
      }
    }

    const cookieStore = await cookies();
    const affCookieCode = cookieStore.get(AFF_COOKIE_NAME)?.value ?? null;

    const order = await createOrder({
      skuId: body.skuId,
      quantity: body.quantity,
      payChannel: body.payChannel,
      couponCode: body.couponCode,
      formData: body.formData,
      userId: user?.id ?? null,
      userReferrerId: user?.referrerId ?? null,
      guestEmail: body.guestEmail,
      queryPassword: body.queryPassword,
      affCookieCode,
      renewSeatId: body.renewSeatId,
      ip,
    });

    if (!user) {
      cookieStore.set(`${ORDER_ACCESS_COOKIE_PREFIX}${order.orderNo}`, signOrderAccessToken(order.orderNo), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
    }

    const payUrl =
      body.payChannel === "mock"
        ? `/pay/mock/${order.orderNo}`
        : body.payChannel.startsWith("usdt_")
          ? `/pay/crypto/${order.orderNo}`
          : `/pay/qr/${order.orderNo}`;

    return NextResponse.json({
      orderNo: order.orderNo,
      totalAmount: order.totalAmount.toString(),
      payChannel: order.payChannel,
      payUrl,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
