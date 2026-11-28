import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1).max(80),
  nameEn: z.string().min(1).max(80),
  price: z.union([z.string(), z.number()]),
  originalPrice: z.union([z.string(), z.number()]).optional().nullable(),
  durationDays: z.number().int().positive().optional().nullable(),
  newapiQuota: z.number().int().positive().optional().nullable(),
  minQty: z.number().int().min(1).default(1),
  maxQty: z.number().int().min(1).default(10),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  sort: z.number().int().default(0),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    const item = await prisma.sku.create({
      data: {
        productId: body.productId,
        name: body.name.trim(),
        nameEn: body.nameEn.trim(),
        price: String(body.price),
        originalPrice:
          body.originalPrice !== undefined && body.originalPrice !== null && body.originalPrice !== ""
            ? String(body.originalPrice)
            : null,
        durationDays: body.durationDays ?? null,
        newapiQuota: body.newapiQuota ?? null,
        minQty: body.minQty,
        maxQty: body.maxQty,
        status: body.status,
        sort: body.sort,
      },
    });
    await writeAdminLog({
      userId: admin.id,
      action: "SKU_CREATE",
      target: item.id,
      detail: body,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
