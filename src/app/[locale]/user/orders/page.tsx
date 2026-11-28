import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth";
import { UserOrdersClient } from "@/components/user-orders-client";

export const dynamic = "force-dynamic";

export default async function UserOrdersPage() {
  const user = await requireUser();
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <UserOrdersClient
      orders={orders.map((o) => {
        const snap = (o.productSnapshot as { productName?: string; skuName?: string }) ?? {};
        return {
          id: o.id,
          orderNo: o.orderNo,
          productName: snap.productName ?? "AI 会员商品",
          skuName: snap.skuName ?? "-",
          deliveryType: o.deliveryType,
          quantity: o.quantity,
          totalAmount: o.totalAmount.toFixed(2),
          discountAmount: o.discountAmount.toFixed(2),
          payChannel: o.payChannel,
          status: o.status,
          deliveryContent: o.deliveryContent,
          receipt: o.receipt,
          createdAtLabel: o.createdAt.toISOString().slice(0, 16).replace("T", " "),
        };
      })}
    />
  );
}
