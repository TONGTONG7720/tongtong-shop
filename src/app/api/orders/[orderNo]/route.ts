import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { getClientIp, handleApiError } from "@/lib/request";
import {
  getCurrentUser,
  ORDER_ACCESS_COOKIE_PREFIX,
  verifyOrderAccessToken,
} from "@/server/auth";
import { markPaid } from "@/server/orders";
import {
  releaseCryptoAmountLock,
  verifyCryptoOrderPayment,
} from "@/server/payments/crypto";
import { queryYipayOrder } from "@/server/payments/yipay";
import { checkRateLimit } from "@/server/ratelimit";
import { getSetting } from "@/server/settings";

async function acquirePollLock(
  redisKey: string,
  fallbackKey: string,
  ttlSeconds: number
): Promise<boolean> {
  try {
    return (await redis.set(redisKey, "1", "EX", ttlSeconds, "NX")) === "OK";
  } catch {
    return (await checkRateLimit(fallbackKey, 1, ttlSeconds)).allowed;
  }
}

async function findOrderWithSeats(orderNo: string) {
  return prisma.order.findUnique({
    where: { orderNo },
    include: {
      sharedSeats: {
        include: {
          account: {
            select: {
              username: true,
              password: true,
              extraInfo: true,
              expiresAt: true,
            },
          },
        },
      },
    },
  });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orderNo: string }> }
) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`order:detail:${ip}`, 60, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
    }

    const { orderNo } = await params;
    let order = await findOrderWithSeats(orderNo);

    if (!order) {
      return NextResponse.json({ error: "订单不存在" }, { status: 404 });
    }

    if (order.status === "PENDING" && order.payChannel.startsWith("usdt_")) {
      const cryptoPay = await getSetting("cryptoPay");
      if (cryptoPay.enabled) {
        const forceSync = req.nextUrl.searchParams.get("sync") === "1";
        const ttl = forceSync ? 2 : 5;
        const allowPoll = await acquirePollLock(
          `ai_shop:crypto_poll:${order.orderNo}`,
          `poll_sync:crypto:${order.orderNo}`,
          ttl
        );
        if (allowPoll) {
          const remote = await verifyCryptoOrderPayment(cryptoPay, order);
          if (remote.paid) {
            await markPaid({
              orderNo: order.orderNo,
              tradeNo: remote.txHash,
              channel: order.payChannel,
              amount: order.totalAmount,
              raw: remote.raw,
            }).catch((err) => {
              console.error("[Crypto Poll markPaid]", err);
            });
            await releaseCryptoAmountLock(order.productSnapshot as Record<string, unknown>);
            order = (await findOrderWithSeats(orderNo)) ?? order;
          }
        }
      }
    } else if (order.status === "PENDING" && order.payChannel !== "mock") {
      const yipay = await getSetting("yipay");
      if (yipay.enabled && yipay.gatewayUrl && yipay.pid && yipay.key) {
        const forceSync = req.nextUrl.searchParams.get("sync") === "1";
        const ttl = forceSync ? 2 : 3;
        const allowPoll = await acquirePollLock(
          `ai_shop:yipay_poll:${order.orderNo}`,
          `poll_sync:yipay:${order.orderNo}`,
          ttl
        );
        if (allowPoll) {
          const remote = await queryYipayOrder(yipay, order.orderNo);
          if (remote.paid) {
            await markPaid({
              orderNo: order.orderNo,
              tradeNo: remote.tradeNo,
              channel: remote.type,
              amount: remote.money,
              raw: remote.raw,
            }).catch((err) => {
              console.error("[Yipay Poll markPaid]", err);
            });
            order = (await findOrderWithSeats(orderNo)) ?? order;
          }
        }
      }
    }

    const user = await getCurrentUser();
    const cookieStore = await cookies();
    const token = cookieStore.get(`${ORDER_ACCESS_COOKIE_PREFIX}${order.orderNo}`)?.value;

    const isOwner = Boolean(user && order.userId && user.id === order.userId);
    const isStaffOrAdmin = Boolean(user && (user.role === "STAFF" || user.role === "ADMIN"));
    const hasGuestToken = verifyOrderAccessToken(order.orderNo, token);
    const canSeeSecret = isOwner || isStaffOrAdmin || hasGuestToken;

    return NextResponse.json({
      orderNo: order.orderNo,
      status: order.status,
      deliveryType: order.deliveryType,
      productSnapshot: order.productSnapshot,
      quantity: order.quantity,
      unitPrice: order.unitPrice.toString(),
      discountAmount: order.discountAmount.toString(),
      totalAmount: order.totalAmount.toString(),
      payChannel: order.payChannel,
      expiresAt: order.expiresAt,
      paidAt: order.paidAt,
      completedAt: order.completedAt,
      createdAt: order.createdAt,
      canSeeSecret,
      deliveryContent: canSeeSecret ? order.deliveryContent : null,
      receipt: canSeeSecret ? order.receipt : null,
      sharedSeats: canSeeSecret
        ? order.sharedSeats.map((s) => ({
            id: s.id,
            status: s.status,
            startAt: s.startAt,
            endAt: s.endAt,
            username: s.account.username,
            password: s.account.password,
            extraInfo: s.account.extraInfo,
          }))
        : [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
