import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  type: z.enum(["FAQ", "TUTORIAL"]).optional(),
  title: z.string().min(1).max(200).optional(),
  titleEn: z.string().min(1).max(200).optional(),
  content: z.string().min(1).optional(),
  contentEn: z.string().min(1).optional(),
  sort: z.number().int().optional(),
  published: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const item = await prisma.article.update({ where: { id }, data: body });
    await writeAdminLog({
      userId: admin.id,
      action: "ARTICLE_UPDATE",
      target: id,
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
    await prisma.article.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "ARTICLE_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
