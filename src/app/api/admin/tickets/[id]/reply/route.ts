import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  content: z.string().min(1).max(3000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    const body = schema.parse(await req.json());

    await prisma.$transaction([
      prisma.ticketMessage.create({
        data: {
          ticketId: id,
          authorType: staff.role === "ADMIN" ? "ADMIN" : "STAFF",
          authorId: staff.id,
          content: body.content.trim(),
        },
      }),
      prisma.ticket.update({
        where: { id },
        data: { status: "REPLIED" },
      }),
    ]);

    await writeAdminLog({
      userId: staff.id,
      action: "TICKET_REPLY",
      target: id,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
