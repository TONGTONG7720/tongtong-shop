import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth";
import { UserTicketsClient } from "@/components/user-tickets-client";

export const dynamic = "force-dynamic";

export default async function UserTicketsPage() {
  const user = await requireUser();
  const tickets = await prisma.ticket.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      order: { select: { orderNo: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  return (
    <UserTicketsClient
      tickets={tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        status: t.status,
        orderNo: t.order?.orderNo ?? null,
        updatedAtLabel: t.updatedAt.toISOString().slice(0, 16).replace("T", " "),
        messages: t.messages.map((m) => ({
          id: m.id,
          authorType: m.authorType,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
        })),
      }))}
    />
  );
}
