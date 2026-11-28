import { NextRequest, NextResponse } from "next/server";
import { prisma, type TicketStatus } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole("STAFF");
    const status = req.nextUrl.searchParams.get("status") as TicketStatus | null;
    const items = await prisma.ticket.findMany({
      where: { status: status || undefined },
      orderBy: { updatedAt: "desc" },
      take: 150,
      include: {
        user: { select: { email: true, nickname: true } },
        order: { select: { orderNo: true, status: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
