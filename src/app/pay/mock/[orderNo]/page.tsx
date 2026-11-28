import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSetting, isMockPayAvailable } from "@/server/settings";
import { Card } from "@/components/ui/primitives";
import { MockPayButton } from "@/components/mock-pay-button";

export const dynamic = "force-dynamic";

export default async function MockPayPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const mockPay = await getSetting("mockPay");
  if (!isMockPayAvailable(mockPay)) {
    notFound();
  }

  const { orderNo } = await params;
  const order = await prisma.order.findUnique({ where: { orderNo } });
  if (!order) {
    notFound();
  }

  const snapshot = (order.productSnapshot as { productName?: string; skuName?: string }) ?? {};

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      <div className="bg-tech-grid pointer-events-none fixed inset-0 -z-10 opacity-50" />
      <Card className="w-full max-w-md p-7 space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#10A37F]/35 bg-[#10A37F]/15 text-emerald-700 dark:text-[#1CC99E]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-700 dark:text-[#1CC99E]">
            DEV / TEST SANDBOX
          </p>
          <h1 className="text-xl font-bold">模拟支付收银台</h1>
        </div>
        <div className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)]/60 p-4 text-sm">
          <div className="flex justify-between text-xs">
            <span className="text-[var(--muted-foreground)]">订单号</span>
            <span className="font-mono font-semibold">{order.orderNo}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-[var(--muted-foreground)]">商品</span>
            <span className="font-medium">
              {snapshot.productName} · {snapshot.skuName}
            </span>
          </div>
          <div className="flex items-baseline justify-between font-bold pt-2.5 border-t border-[var(--border)]">
            <span className="text-sm">应付金额</span>
            <span className="font-mono text-2xl text-[var(--foreground)]">
              ¥{order.totalAmount.toFixed(2)}
            </span>
          </div>
        </div>
        <MockPayButton orderNo={order.orderNo} />
      </Card>
    </div>
  );
}
