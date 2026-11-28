import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  username: z.string().min(1).optional(),
  password: z.string().min(1).optional(),
  extraInfo: z.string().optional().nullable(),
  maxSeats: z.number().int().min(1).optional(),
  expiresAt: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const data: Record<string, unknown> = { ...body };
    if (body.expiresAt) data.expiresAt = new Date(body.expiresAt);
    const item = await prisma.sharedAccount.update({
      where: { id },
      data: data as never,
    });
    await writeAdminLog({
      userId: admin.id,
      action: "SHARED_ACCOUNT_UPDATE",
      target: id,
      detail: { username: item.username, maxSeats: item.maxSeats, passwordUpdated: Boolean(body.password) },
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
    await prisma.sharedAccount.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "SHARED_ACCOUNT_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
