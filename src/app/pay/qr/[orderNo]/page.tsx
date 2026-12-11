import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isValidQrUrl } from "@/server/payments/qrpay";
import { getSetting } from "@/server/settings";
import { QrPayClient } from "@/components/qr-pay-client";

export const dynamic = "force-dynamic";

export default async function QrPayPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const { orderNo } = await params;
  const [order, qrPay] = await Promise.all([
    prisma.order.findUnique({ where: { orderNo } }),
    getSetting("qrPay"),
  ]);

  if (!order || (order.payChannel !== "alipay" && order.payChannel !== "wxpay")) {
    notFound();
  }

  if (order.status !== "PENDING") {
    redirect(`/orders/${order.orderNo}`);
  }

  const channel = order.payChannel;
  const qrUrl = channel === "alipay" ? qrPay.alipayQrUrl : qrPay.wxpayQrUrl;
  if (!qrPay.enabled || !isValidQrUrl(qrUrl)) {
    redirect(`/orders/${order.orderNo}`);
  }

  const snap = (order.productSnapshot ?? {}) as Record<string, unknown>;
  const productName = typeof snap.productName === "string" ? snap.productName : "AI 会员服务";
  const skuName = typeof snap.skuName === "string" ? snap.skuName : "";
  const payAmount =
    typeof snap.qrPayAmount === "string" ? snap.qrPayAmount : order.totalAmount.toFixed(2);
  const offsetCents =
    typeof snap.qrPayOffsetCents === "number" ? snap.qrPayOffsetCents : 0;
  const accountName =
    channel === "alipay" ? qrPay.alipayAccountName : qrPay.wxpayAccountName;

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="bg-tech-grid pointer-events-none fixed inset-0 -z-10 opacity-50" />
      <QrPayClient
        orderNo={order.orderNo}
        productTitle={`${productName}${skuName ? ` · ${skuName}` : ""}`}
        totalCny={order.totalAmount.toFixed(2)}
        payAmount={payAmount}
        offsetCents={offsetCents}
        channel={channel}
        qrUrl={qrUrl}
        accountName={accountName}
        noticeText={qrPay.noticeText}
        expiresAt={order.expiresAt.toISOString()}
      />
    </div>
  );
}
