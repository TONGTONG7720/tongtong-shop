import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  status: z.enum(["OPEN", "REPLIED", "CLOSED"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const item = await prisma.ticket.update({
      where: { id },
      data: { status: body.status },
    });
    await writeAdminLog({
      userId: staff.id,
      action: "TICKET_STATUS",
      target: id,
      detail: body,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
