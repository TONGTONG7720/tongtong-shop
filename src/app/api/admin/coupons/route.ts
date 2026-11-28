import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  code: z.string().min(2).max(40),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.union([z.string(), z.number()]),
  minAmount: z.union([z.string(), z.number()]).default("0"),
  maxUses: z.number().int().positive().optional().nullable(),
  perUserLimit: z.number().int().min(1).default(1),
  productIds: z.array(z.string()).optional().nullable(),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = schema.parse(await req.json());
    const item = await prisma.coupon.create({
      data: {
        code: body.code.trim().toUpperCase(),
        type: body.type,
        value: String(body.value),
        minAmount: String(body.minAmount),
        maxUses: body.maxUses ?? null,
        perUserLimit: body.perUserLimit,
        productIds: body.productIds && body.productIds.length > 0 ? body.productIds : undefined,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        status: body.status,
      },
    });
    await writeAdminLog({
      userId: admin.id,
      action: "COUPON_CREATE",
      target: item.id,
      detail: { code: item.code },
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
