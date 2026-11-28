import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  maxUses: z.number().int().positive().optional().nullable(),
  endsAt: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const item = await prisma.coupon.update({
      where: { id },
      data: {
        status: body.status,
        maxUses: body.maxUses,
        endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
      },
    });
    await writeAdminLog({
      userId: admin.id,
      action: "COUPON_UPDATE",
      target: id,
      detail: body,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    await prisma.coupon.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "COUPON_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
