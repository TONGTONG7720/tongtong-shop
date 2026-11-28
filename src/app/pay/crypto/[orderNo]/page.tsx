import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { CryptoPayClient } from "@/components/crypto-pay-client";

export const dynamic = "force-dynamic";

export default async function CryptoPayPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const { orderNo } = await params;
  const order = await prisma.order.findUnique({ where: { orderNo } });

  if (!order || (order.payChannel !== "usdt_trc20" && order.payChannel !== "usdt_bep20")) {
    notFound();
  }

  if (order.status !== "PENDING") {
    redirect(`/orders/${order.orderNo}`);
  }

  const snap = (order.productSnapshot ?? {}) as Record<string, unknown>;
  const cryptoAddress = typeof snap.cryptoAddress === "string" ? snap.cryptoAddress : "";
  const cryptoAmount = typeof snap.cryptoAmount === "string" ? snap.cryptoAmount : "";
  const cryptoRate = typeof snap.cryptoRate === "number" ? snap.cryptoRate : 7.2;

  if (!cryptoAddress || !cryptoAmount) {
    redirect(`/orders/${order.orderNo}`);
  }

  const productName = typeof snap.productName === "string" ? snap.productName : "AI 会员服务";
  const skuName = typeof snap.skuName === "string" ? snap.skuName : "";
  const qrDataUrl = await QRCode.toDataURL(cryptoAddress, { width: 220, margin: 1 });

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="bg-tech-grid pointer-events-none fixed inset-0 -z-10 opacity-50" />
      <CryptoPayClient
        orderNo={order.orderNo}
        productTitle={`${productName}${skuName ? ` · ${skuName}` : ""}`}
        totalCny={order.totalAmount.toFixed(2)}
        network={order.payChannel}
        cryptoAddress={cryptoAddress}
        cryptoAmount={cryptoAmount}
        cryptoRate={cryptoRate}
        qrDataUrl={qrDataUrl}
        expiresAt={order.expiresAt.toISOString()}
      />
    </div>
  );
}
