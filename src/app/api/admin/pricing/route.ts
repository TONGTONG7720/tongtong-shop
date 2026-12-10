import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import { recalculateAllPricesFromCost, syncPricesFromAiprice } from "@/server/price-sync";
import { syncUpstreamStock } from "@/server/stock-monitor";
import { getSetting, setSetting } from "@/server/settings";

const postSchema = z.object({
  action: z.enum(["syncNow", "recalcAll", "checkStockNow"]),
  markupPercent: z.number().min(0).max(500).optional(),
  productId: z.string().optional(),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const pricing = await getSetting("pricing");
    return NextResponse.json({ pricing });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = postSchema.parse(await req.json());

    if (body.action === "recalcAll") {
      if (body.markupPercent !== undefined) {
        await setSetting("pricing", { markupPercent: body.markupPercent });
      }
      const result = await recalculateAllPricesFromCost({
        markupPercent: body.markupPercent,
      });
      await writeAdminLog({
        userId: admin.id,
        action: "PRICING_RECALC_ALL",
        target: "pricing",
        detail: result as unknown as object,
        ip: getClientIp(req),
      });
      const pricing = await getSetting("pricing");
      return NextResponse.json({ ok: true, result, pricing });
    }

    if (body.action === "checkStockNow") {
      const result = await syncUpstreamStock({
        force: true,
        productId: body.productId,
        triggeredBy: admin.email,
      });
      await writeAdminLog({
        userId: admin.id,
        action: "STOCK_CHECK_NOW",
        target: body.productId ?? "stock",
        detail: result as unknown as object,
        ip: getClientIp(req),
      });
      const pricing = await getSetting("pricing");
      return NextResponse.json({ ok: true, result, pricing });
    }

    const result = await syncPricesFromAiprice({
      force: true,
      triggeredBy: admin.email,
    });
    await writeAdminLog({
      userId: admin.id,
      action: "PRICING_SYNC_NOW",
      target: "pricing",
      detail: result as unknown as object,
      ip: getClientIp(req),
    });
    const pricing = await getSetting("pricing");
    return NextResponse.json({ ok: true, result, pricing });
  } catch (err) {
    return handleApiError(err);
  }
}
