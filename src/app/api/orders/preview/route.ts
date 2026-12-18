import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { AFF_COOKIE_NAME, getCurrentUser } from "@/server/auth";
import { calculateOrderPricing } from "@/server/pricing";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  skuId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  couponCode: z.string().optional().nullable(),
  guestEmail: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(`order:preview:${getClientIp(req)}`, 45, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "计价请求过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const user = await getCurrentUser();
    const cookieStore = await cookies();
    const affCookieCode = cookieStore.get(AFF_COOKIE_NAME)?.value ?? null;
    const res = await calculateOrderPricing({
      skuId: body.skuId,
      quantity: body.quantity,
      couponCode: body.couponCode,
      userId: user?.id ?? null,
      guestEmail: body.guestEmail,
      affCookieCode,
    });

    return NextResponse.json({
      unitPrice: res.unitPrice.toFixed(2),
      subtotal: res.subtotal.toFixed(2),
      discountAmount: res.discountAmount.toFixed(2),
      totalAmount: res.totalAmount.toFixed(2),
      pricingMode: res.pricingMode,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
