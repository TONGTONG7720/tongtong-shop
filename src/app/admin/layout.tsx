import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { AdminShell } from "@/components/admin/sidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) {
    redirect("/login");
  }

  const [site, security, pendingManual, attentionOrders, openTickets, pendingWithdrawals, cardSkus] =
    await Promise.all([
      getSetting("site"),
      getSetting("security"),
      prisma.order.count({ where: { deliveryType: "MANUAL", status: "PROCESSING" } }),
      prisma.order.count({ where: { needsAttention: true } }),
      prisma.ticket.count({ where: { status: { in: ["OPEN", "REPLIED"] } } }),
      prisma.withdrawal.count({ where: { status: "PENDING" } }),
      prisma.sku.findMany({
        where: { status: "ACTIVE", product: { deliveryType: "CARD", status: "ACTIVE" } },
        select: {
          _count: { select: { cardKeys: { where: { status: "AVAILABLE" } } } },
        },
      }),
    ]);

  const lowStockCount = cardSkus.filter(
    (s) => s._count.cardKeys <= security.lowStockThreshold
  ).length;

  return (
    <AdminShell
      role={user.role}
      email={user.email}
      siteName={site.name || "瞳瞳 super shop"}
      logoUrl={site.logoUrl || "/logo.jpg"}
      badges={{
        orders: pendingManual + attentionOrders,
        tickets: openTickets,
        withdrawals: pendingWithdrawals,
        lowStock: lowStockCount,
      }}
    >
      {children}
    </AdminShell>
  );
}
