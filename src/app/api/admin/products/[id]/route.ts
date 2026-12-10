import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { normalizeProductSlug } from "@/lib/utils";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const formFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  labelEn: z.string().optional(),
  type: z.enum(["text", "email", "textarea", "password"]),
  required: z.boolean().default(true),
});

const schema = z.object({
  categoryId: z.string().min(1).optional(),
  slug: z.string().min(1).max(80).optional(),
  name: z.string().min(1).max(120).optional(),
  nameEn: z.string().min(1).max(120).optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  descriptionEn: z.string().optional(),
  tutorial: z.string().optional().nullable(),
  deliveryType: z.enum(["CARD", "MANUAL", "SHARED", "NEWAPI"]).optional(),
  commissionRate: z.union([z.string(), z.number()]).optional().nullable(),
  formFields: z.array(formFieldSchema).optional().nullable(),
  supplierKey: z.string().optional().nullable(),
  supplierConfig: z.record(z.string(), z.unknown()).optional().nullable(),
  requireLogin: z.boolean().optional(),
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
    if (body.slug !== undefined) {
      data.slug = normalizeProductSlug(body.slug).slice(0, 80);
    }
    if ("commissionRate" in body) {
      data.commissionRate =
        body.commissionRate !== undefined && body.commissionRate !== null && body.commissionRate !== ""
          ? String(body.commissionRate)
          : null;
    }
    if ("supplierConfig" in body) {
      data.supplierConfig =
        body.supplierConfig === null ? Prisma.DbNull : (body.supplierConfig as unknown as object);
    }
    const item = await prisma.product.update({
      where: { id },
      data: data as never,
    });
    await writeAdminLog({
      userId: admin.id,
      action: "PRODUCT_UPDATE",
      target: id,
      detail: body,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(
        { error: "该商品路径 Slug 已存在，请换一个名称或后缀" },
        { status: 409 }
      );
    }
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
    await prisma.product.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "PRODUCT_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
