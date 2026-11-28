import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.withdrawal.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: { select: { email: true, nickname: true } },
        processedBy: { select: { email: true } },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
