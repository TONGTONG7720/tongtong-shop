import { NextRequest, NextResponse } from "next/server";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { sendOrderDeliveryEmail } from "@/server/notify";
import { writeAdminLog } from "@/server/admin-log";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const staff = await requireRole("STAFF");
    const { id } = await params;
    await sendOrderDeliveryEmail(id);
    await writeAdminLog({
      userId: staff.id,
      action: "ORDER_RESEND_EMAIL",
      target: id,
      ip: getClientIp(req),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
