import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { completeManualOrder } from "@/server/orders";

const schema = z.object({
  receipt: z.string().min(1).max(2000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const order = await completeManualOrder({
      orderId: id,
      staffUserId: staff.id,
      receipt: body.receipt,
      ip: getClientIp(req),
    });
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
