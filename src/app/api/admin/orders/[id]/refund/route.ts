import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { refundOrder } from "@/server/orders";

const schema = z.object({
  note: z.string().max(1000).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json().catch(() => ({})));
    const order = await refundOrder({
      orderId: id,
      adminUserId: admin.id,
      note: body.note,
      ip: getClientIp(req),
    });
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
