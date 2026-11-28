import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole("ADMIN");
    const skuId = req.nextUrl.searchParams.get("skuId") || undefined;
    const status = req.nextUrl.searchParams.get("status") as
      | "AVAILABLE"
      | "LOCKED"
      | "SOLD"
      | null;

    const cards = await prisma.cardKey.findMany({
      where: { skuId, status: status || undefined },
      orderBy: { createdAt: "asc" },
      select: { content: true },
    });

    const text = cards.map((c) => c.content).join("\n");
    return new NextResponse(text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="cards-export.txt"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
