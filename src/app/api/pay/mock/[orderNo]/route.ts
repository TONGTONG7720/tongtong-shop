import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { markPaid } from "@/server/orders";
import { getSetting, isMockPayAvailable } from "@/server/settings";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ orderNo: string }> }
) {
  try {
    const mockPay = await getSetting("mockPay");
    if (!isMockPayAvailable(mockPay)) {
      return NextResponse.json({ error: "Not Found" }, { status: 404 });
    }

    const { orderNo } = await params;
    const order = await prisma.order.findUnique({ where: { orderNo } });
    if (!order) {
      return NextResponse.json({ error: "订单不存在" }, { status: 404 });
    }

    const result = await markPaid({
      orderNo: order.orderNo,
      tradeNo: `MOCK-${order.orderNo}-${Date.now()}`,
      channel: "mock",
      amount: order.totalAmount,
      raw: { mock: true },
    });

    return NextResponse.json({
      ok: true,
      orderNo: result.order.orderNo,
      status: result.order.status,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
