import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  name: z.string().min(1).max(80).optional(),
  nameEn: z.string().min(1).max(80).optional(),
  price: z.union([z.string(), z.number()]).optional(),
  originalPrice: z.union([z.string(), z.number()]).optional().nullable(),
  durationDays: z.number().int().positive().optional().nullable(),
  newapiQuota: z.number().int().positive().optional().nullable(),
  minQty: z.number().int().min(1).optional(),
  maxQty: z.number().int().min(1).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  sort: z.number().int().optional(),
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
    if (body.price !== undefined) data.price = String(body.price);
    if ("originalPrice" in body) {
      data.originalPrice =
        body.originalPrice !== undefined && body.originalPrice !== null && body.originalPrice !== ""
          ? String(body.originalPrice)
          : null;
    }
    const item = await prisma.sku.update({ where: { id }, data: data as never });
    await writeAdminLog({
      userId: admin.id,
      action: "SKU_UPDATE",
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
    await prisma.sku.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "SKU_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
