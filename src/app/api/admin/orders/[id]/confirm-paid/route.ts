import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import { markPaid } from "@/server/orders";
import { releaseQrAmountLock } from "@/server/payments/qrpay";

const bodySchema = z
  .object({
    note: z.string().max(300).optional(),
  })
  .optional();

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    const rawBody = await req.json().catch(() => ({}));
    const body = bodySchema.parse(rawBody);
    const note = body?.note?.trim();

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: "订单不存在" }, { status: 404 });
    }
    if (order.status !== "PENDING" && order.status !== "EXPIRED") {
      return NextResponse.json(
        { error: "仅待支付或刚超时的订单可执行确认收款" },
        { status: 400 }
      );
    }

    const snap = order.productSnapshot as Record<string, unknown> | null;
    const receivedAmount =
      snap && typeof snap.qrPayAmount === "string"
        ? snap.qrPayAmount
        : order.totalAmount.toFixed(2);

    const outcome = await markPaid({
      orderNo: order.orderNo,
      tradeNo: `manual_${order.payChannel}_${order.orderNo}_${Date.now()}`,
      channel: order.payChannel,
      amount: order.totalAmount,
      raw: {
        source: "admin_manual_confirm",
        confirmedBy: staff.email,
        receivedAmount,
        ...(note ? { note } : {}),
      },
    });

    await releaseQrAmountLock(snap);

    await writeAdminLog({
      userId: staff.id,
      action: "ORDER_CONFIRM_PAID",
      target: order.orderNo,
      detail: {
        channel: order.payChannel,
        totalAmount: order.totalAmount.toString(),
        receivedAmount,
        ...(note ? { note } : {}),
      },
      ip: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      order: outcome.order,
      alreadyProcessed: outcome.alreadyProcessed,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
