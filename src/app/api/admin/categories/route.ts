import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  name: z.string().min(1).max(60),
  nameEn: z.string().min(1).max(60),
  icon: z.string().max(40).optional().nullable(),
  sort: z.number().int().default(0),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.category.findMany({
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      include: { _count: { select: { products: true } } },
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
    const item = await prisma.category.create({ data: body });
    await writeAdminLog({
      userId: admin.id,
      action: "CATEGORY_CREATE",
      target: item.id,
      detail: body,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
