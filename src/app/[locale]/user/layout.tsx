import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/server/auth";
import { UserSidebar } from "@/components/user-sidebar";

export const dynamic = "force-dynamic";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [orderCount, activeSeatCount, openTicketCount] = await Promise.all([
    prisma.order.count({ where: { userId: user.id } }),
    prisma.sharedSeat.count({ where: { userId: user.id, status: "ACTIVE" } }),
    prisma.ticket.count({ where: { userId: user.id, status: { in: ["OPEN", "REPLIED"] } } }),
  ]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:py-10 md:flex-row">
      <UserSidebar
        user={{
          nickname: user.nickname,
          email: user.email,
          role: user.role,
          vipLevel: user.vipLevel,
          affCode: user.affCode,
          commissionBalance: user.commissionBalance.toFixed(2),
        }}
        counts={{
          orders: orderCount,
          activeSeats: activeSeatCount,
          openTickets: openTicketCount,
        }}
      />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
