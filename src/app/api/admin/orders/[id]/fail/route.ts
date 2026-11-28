import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { failOrder } from "@/server/orders";

const schema = z.object({
  reason: z.string().min(1).max(1000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const order = await failOrder({
      orderId: id,
      staffUserId: staff.id,
      reason: body.reason,
      ip: getClientIp(req),
    });
    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
