import { prisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth";
import { formatDateTime } from "@/lib/utils";
import { UserSeatsClient } from "@/components/user-seats-client";

export const dynamic = "force-dynamic";

export default async function UserSeatsPage() {
  const user = await requireUser();
  const seats = await prisma.sharedSeat.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      account: {
        include: {
          product: { select: { name: true, slug: true } },
        },
      },
      order: { select: { orderNo: true } },
    },
  });

  return (
    <UserSeatsClient
      seats={seats.map((seat) => ({
        id: seat.id,
        status: seat.status,
        productName: seat.account.product.name,
        productSlug: seat.account.product.slug,
        orderNo: seat.order.orderNo,
        username: seat.account.username,
        password: seat.account.password,
        extraInfo: seat.account.extraInfo,
        startAtLabel: formatDateTime(seat.startAt),
        endAtIso: seat.endAt ? seat.endAt.toISOString() : null,
        endAtLabel: formatDateTime(seat.endAt),
      }))}
    />
  );
}
