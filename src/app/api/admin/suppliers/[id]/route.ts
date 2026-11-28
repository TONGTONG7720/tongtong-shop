import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import { syncStoreBalance } from "@/server/upstream";

const patchSchema = z.object({
  action: z.enum(["update", "syncBalance"]).default("update"),
  name: z.string().trim().min(1).max(80).optional(),
  baseUrl: z.string().trim().min(1).optional(),
  merchantId: z.string().trim().min(1).optional(),
  apiKey: z.string().trim().min(1).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  priority: z.number().int().min(0).max(999).optional(),
  lowBalanceThreshold: z.number().min(0).max(100000).optional(),
  extraConfig: z.record(z.string(), z.unknown()).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = patchSchema.parse(await req.json());

    if (body.action === "syncBalance") {
      const res = await syncStoreBalance(id);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    const updated = await prisma.upstreamStore.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.baseUrl !== undefined ? { baseUrl: body.baseUrl } : {}),
        ...(body.merchantId !== undefined ? { merchantId: body.merchantId } : {}),
        ...(body.apiKey !== undefined ? { apiKey: body.apiKey } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.lowBalanceThreshold !== undefined
          ? { lowBalanceThreshold: new Prisma.Decimal(body.lowBalanceThreshold.toFixed(2)) }
          : {}),
        ...(body.extraConfig !== undefined
          ? {
              extraConfig:
                body.extraConfig === null
                  ? Prisma.DbNull
                  : (body.extraConfig as Prisma.InputJsonValue),
            }
          : {}),
      },
    });

    await writeAdminLog({
      userId: admin.id,
      action: "UPSTREAM_STORE_UPDATE",
      target: id,
      detail: { status: updated.status, priority: updated.priority },
      ip: getClientIp(req),
    });

    return NextResponse.json({
      store: {
        ...updated,
        cachedBalance: updated.cachedBalance?.toString() ?? null,
        lowBalanceThreshold: updated.lowBalanceThreshold.toString(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    await prisma.upstreamStore.delete({ where: { id } });

    await writeAdminLog({
      userId: admin.id,
      action: "UPSTREAM_STORE_DELETE",
      target: id,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
