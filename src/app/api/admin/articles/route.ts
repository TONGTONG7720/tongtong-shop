import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  type: z.enum(["FAQ", "TUTORIAL"]),
  title: z.string().min(1).max(200),
  titleEn: z.string().min(1).max(200),
  content: z.string().min(1),
  contentEn: z.string().min(1),
  sort: z.number().int().default(0),
  published: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.article.findMany({
      orderBy: [{ type: "asc" }, { sort: "asc" }, { createdAt: "desc" }],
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
    const item = await prisma.article.create({ data: body });
    await writeAdminLog({
      userId: admin.id,
      action: "ARTICLE_CREATE",
      target: item.id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
