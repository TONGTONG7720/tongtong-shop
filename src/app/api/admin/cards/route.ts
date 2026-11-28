import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const importSchema = z.object({
  skuId: z.string().min(1),
  rawText: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    await requireRole("ADMIN");
    const skuId = req.nextUrl.searchParams.get("skuId") || undefined;
    const status = req.nextUrl.searchParams.get("status") as
      | "AVAILABLE"
      | "LOCKED"
      | "SOLD"
      | null;

    const items = await prisma.cardKey.findMany({
      where: {
        skuId,
        status: status || undefined,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        sku: { include: { product: { select: { name: true } } } },
        order: { select: { orderNo: true } },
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
    const body = importSchema.parse(await req.json());

    const lines = body.rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const uniqueLines = Array.from(new Set(lines));

    if (uniqueLines.length === 0) {
      return NextResponse.json({ error: "没有有效的卡密内容" }, { status: 400 });
    }

    const existing = await prisma.cardKey.findMany({
      where: { skuId: body.skuId, content: { in: uniqueLines } },
      select: { content: true },
    });
    const existingSet = new Set(existing.map((e) => e.content));
    const toInsert = uniqueLines.filter((line) => !existingSet.has(line));

    if (toInsert.length > 0) {
      await prisma.cardKey.createMany({
        data: toInsert.map((content) => ({
          skuId: body.skuId,
          content,
          status: "AVAILABLE",
        })),
      });
    }

    await writeAdminLog({
      userId: admin.id,
      action: "CARD_IMPORT",
      target: body.skuId,
      detail: { totalLines: lines.length, uniqueLines: uniqueLines.length, inserted: toInsert.length },
      ip: getClientIp(req),
    });

    return NextResponse.json({
      total: lines.length,
      inserted: toInsert.length,
      duplicatesSkipped: uniqueLines.length - toInsert.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
