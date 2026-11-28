import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const card = await prisma.cardKey.findUnique({ where: { id } });
    if (!card) {
      return NextResponse.json({ error: "卡密不存在" }, { status: 404 });
    }
    if (card.status !== "AVAILABLE") {
      return NextResponse.json({ error: "仅可删除未售出的卡密" }, { status: 400 });
    }
    await prisma.cardKey.delete({ where: { id } });
    await writeAdminLog({
      userId: admin.id,
      action: "CARD_DELETE",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
