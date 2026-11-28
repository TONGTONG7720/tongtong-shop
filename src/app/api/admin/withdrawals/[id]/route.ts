import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { processWithdrawal } from "@/server/withdrawals";

const schema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  adminNote: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json());
    const item = await processWithdrawal({
      withdrawalId: id,
      adminUserId: admin.id,
      action: body.action,
      adminNote: body.adminNote,
      ip: getClientIp(req),
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
