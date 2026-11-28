import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  getCurrentUser,
  ORDER_ACCESS_COOKIE_PREFIX,
  verifyOrderAccessToken,
} from "@/server/auth";
import { OrderDetailClient } from "@/components/order-detail-client";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const { orderNo } = await params;
  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: {
      sharedSeats: {
        include: {
          account: {
            select: { username: true, password: true, extraInfo: true },
          },
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const token = cookieStore.get(`${ORDER_ACCESS_COOKIE_PREFIX}${order.orderNo}`)?.value;
  const isOwner = Boolean(user && order.userId && user.id === order.userId);
  const isStaffOrAdmin = Boolean(user && (user.role === "STAFF" || user.role === "ADMIN"));
  const canSeeSecret = isOwner || isStaffOrAdmin || verifyOrderAccessToken(order.orderNo, token);

  return (
    <OrderDetailClient
      initial={{
        orderNo: order.orderNo,
        status: order.status,
        deliveryType: order.deliveryType,
        productSnapshot: (order.productSnapshot as Record<string, string>) ?? {},
        quantity: order.quantity,
        unitPrice: order.unitPrice.toString(),
        discountAmount: order.discountAmount.toString(),
        totalAmount: order.totalAmount.toString(),
        payChannel: order.payChannel,
        expiresAt: order.expiresAt.toISOString(),
        paidAt: order.paidAt?.toISOString() ?? null,
        completedAt: order.completedAt?.toISOString() ?? null,
        createdAt: order.createdAt.toISOString(),
        canSeeSecret,
        deliveryContent: canSeeSecret ? order.deliveryContent : null,
        receipt: canSeeSecret ? order.receipt : null,
        sharedSeats: canSeeSecret
          ? order.sharedSeats.map((s) => ({
              id: s.id,
              status: s.status,
              startAt: s.startAt?.toISOString() ?? null,
              endAt: s.endAt?.toISOString() ?? null,
              username: s.account.username,
              password: s.account.password,
              extraInfo: s.account.extraInfo,
            }))
          : [],
      }}
    />
  );
}
