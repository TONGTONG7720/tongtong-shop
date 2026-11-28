import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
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
  categoryId: z.string().min(1),
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  brand: z.string().default("other"),
  description: z.string(),
  descriptionEn: z.string(),
  tutorial: z.string().optional().nullable(),
  deliveryType: z.enum(["CARD", "MANUAL", "SHARED", "NEWAPI"]),
  commissionRate: z.union([z.string(), z.number()]).optional().nullable(),
  formFields: z.array(formFieldSchema).optional().nullable(),
  supplierKey: z.string().optional().nullable(),
  supplierConfig: z.record(z.string(), z.unknown()).optional().nullable(),
  requireLogin: z.boolean().default(false),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  sort: z.number().int().default(0),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.product.findMany({
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      include: {
        category: true,
        skus: { orderBy: [{ sort: "asc" }, { price: "asc" }] },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    const item = await prisma.product.create({
      data: {
        categoryId: body.categoryId,
        slug: body.slug.trim(),
        name: body.name.trim(),
        nameEn: body.nameEn.trim(),
        brand: body.brand,
        description: body.description,
        descriptionEn: body.descriptionEn,
        tutorial: body.tutorial ?? null,
        deliveryType: body.deliveryType,
        commissionRate:
          body.commissionRate !== undefined && body.commissionRate !== null && body.commissionRate !== ""
            ? String(body.commissionRate)
            : null,
        formFields: body.formFields ? (body.formFields as unknown as object) : undefined,
        supplierKey: body.supplierKey || null,
        supplierConfig: body.supplierConfig ? (body.supplierConfig as unknown as object) : undefined,
        requireLogin: body.requireLogin,
        status: body.status,
        sort: body.sort,
      },
    });
    await writeAdminLog({
      userId: admin.id,
      action: "PRODUCT_CREATE",
      target: item.id,
      detail: { slug: item.slug, name: item.name },
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
