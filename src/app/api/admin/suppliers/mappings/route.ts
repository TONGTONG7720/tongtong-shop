import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import { probeSkuQuotes } from "@/server/upstream";

const upsertMapSchema = z.object({
  action: z.enum(["upsert", "probe"]).default("upsert"),
  skuId: z.string().min(1),
  storeId: z.string().min(1).optional(),
  remoteProductId: z.string().trim().min(1).optional(),
  remoteSkuId: z.string().trim().optional().nullable(),
  maxUnitCost: z.number().positive().optional(),
  fallbackCost: z.number().positive().optional().nullable(),
  preferLocalStock: z.boolean().default(true),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  quantity: z.number().int().min(1).max(20).optional(),
});

const patchMapSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  maxUnitCost: z.number().positive().optional(),
  fallbackCost: z.number().positive().optional().nullable(),
  preferLocalStock: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = upsertMapSchema.parse(await req.json());

    if (body.action === "probe") {
      const candidates = await probeSkuQuotes(body.skuId, body.quantity ?? 1);
      return NextResponse.json({ skuId: body.skuId, candidates });
    }

    if (!body.storeId || !body.remoteProductId || body.maxUnitCost === undefined) {
      return NextResponse.json(
        { error: "请选择上游店铺、填写远程商品 ID 并设置最高成本红线" },
        { status: 400 }
      );
    }

    const mapping = await prisma.skuSupplierMap.upsert({
      where: {
        skuId_storeId_remoteProductId: {
          skuId: body.skuId,
          storeId: body.storeId,
          remoteProductId: body.remoteProductId,
        },
      },
      create: {
        skuId: body.skuId,
        storeId: body.storeId,
        remoteProductId: body.remoteProductId,
        remoteSkuId: body.remoteSkuId || null,
        maxUnitCost: new Prisma.Decimal(body.maxUnitCost.toFixed(2)),
        fallbackCost:
          body.fallbackCost !== undefined && body.fallbackCost !== null
            ? new Prisma.Decimal(body.fallbackCost.toFixed(2))
            : null,
        preferLocalStock: body.preferLocalStock,
        status: body.status,
      },
      update: {
        remoteSkuId: body.remoteSkuId || null,
        maxUnitCost: new Prisma.Decimal(body.maxUnitCost.toFixed(2)),
        fallbackCost:
          body.fallbackCost !== undefined && body.fallbackCost !== null
            ? new Prisma.Decimal(body.fallbackCost.toFixed(2))
            : null,
        preferLocalStock: body.preferLocalStock,
        status: body.status,
      },
    });

    await writeAdminLog({
      userId: admin.id,
      action: "SKU_SUPPLIER_MAP_UPSERT",
      target: mapping.id,
      detail: {
        skuId: body.skuId,
        storeId: body.storeId,
        remoteProductId: body.remoteProductId,
        maxUnitCost: body.maxUnitCost,
      },
      ip: getClientIp(req),
    });

    return NextResponse.json({
      mapping: {
        ...mapping,
        maxUnitCost: mapping.maxUnitCost.toString(),
        fallbackCost: mapping.fallbackCost?.toString() ?? null,
        cachedPrice: mapping.cachedPrice?.toString() ?? null,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = patchMapSchema.parse(await req.json());

    const mapping = await prisma.skuSupplierMap.update({
      where: { id: body.id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.preferLocalStock !== undefined
          ? { preferLocalStock: body.preferLocalStock }
          : {}),
        ...(body.maxUnitCost !== undefined
          ? { maxUnitCost: new Prisma.Decimal(body.maxUnitCost.toFixed(2)) }
          : {}),
        ...(body.fallbackCost !== undefined
          ? {
              fallbackCost:
                body.fallbackCost === null
                  ? null
                  : new Prisma.Decimal(body.fallbackCost.toFixed(2)),
            }
          : {}),
      },
    });

    await writeAdminLog({
      userId: admin.id,
      action: "SKU_SUPPLIER_MAP_UPDATE",
      target: body.id,
      detail: { status: mapping.status },
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "缺少映射 ID" }, { status: 400 });
    }
    await prisma.skuSupplierMap.delete({ where: { id } });

    await writeAdminLog({
      userId: admin.id,
      action: "SKU_SUPPLIER_MAP_DELETE",
      target: id,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
