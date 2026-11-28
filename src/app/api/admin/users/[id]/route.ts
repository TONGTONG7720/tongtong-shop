import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";

const schema = z.object({
  role: z.enum(["USER", "STAFF", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "BANNED"]).optional(),
  customCommissionRate: z.union([z.string(), z.number()]).optional().nullable(),
  referrerId: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await req.json());

    if (body.referrerId === id) {
      return NextResponse.json({ error: "不能将自己设为邀请人" }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (body.role !== undefined) data.role = body.role;
    if (body.status !== undefined) data.status = body.status;
    if ("customCommissionRate" in body) {
      data.customCommissionRate =
        body.customCommissionRate !== undefined &&
        body.customCommissionRate !== null &&
        body.customCommissionRate !== ""
          ? String(body.customCommissionRate)
          : null;
    }
    if ("referrerId" in body) {
      data.referrerId = body.referrerId || null;
    }

    const item = await prisma.user.update({
      where: { id },
      data: data as never,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        customCommissionRate: true,
        referrerId: true,
      },
    });

    await writeAdminLog({
      userId: admin.id,
      action: "USER_UPDATE",
      target: id,
      detail: body,
      ip: getClientIp(req),
    });

    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
