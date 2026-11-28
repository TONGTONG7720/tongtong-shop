import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import {
  DUMMY_BCRYPT_HASH,
  ORDER_ACCESS_COOKIE_PREFIX,
  signOrderAccessToken,
  verifyPassword,
} from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  orderNo: z.string().min(6),
  queryPassword: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`order:lookup:${ip}`, 20, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "查询过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const orderNo = body.orderNo.trim();
    const orderRl = await checkRateLimit(`order:lookup:no:${orderNo}`, 10, 600);
    if (!orderRl.allowed) {
      return NextResponse.json({ error: "该订单查询过于频繁，请稍后再试" }, { status: 429 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNo },
      select: {
        orderNo: true,
        queryPasswordHash: true,
        status: true,
      },
    });

    if (!order || !order.queryPasswordHash) {
      await verifyPassword(body.queryPassword.trim(), DUMMY_BCRYPT_HASH);
      return NextResponse.json({ error: "订单号或查询密码错误" }, { status: 401 });
    }

    const ok = await verifyPassword(body.queryPassword.trim(), order.queryPasswordHash);
    if (!ok) {
      return NextResponse.json({ error: "订单号或查询密码错误" }, { status: 401 });
    }

    const cookieStore = await cookies();
    cookieStore.set(
      `${ORDER_ACCESS_COOKIE_PREFIX}${order.orderNo}`,
      signOrderAccessToken(order.orderNo),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      }
    );

    return NextResponse.json({ ok: true, orderNo: order.orderNo });
  } catch (err) {
    return handleApiError(err);
  }
}
