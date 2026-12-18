import { NextRequest, NextResponse } from "next/server";
import { prisma, type DeliveryType, type OrderStatus } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole("STAFF");
    const status = req.nextUrl.searchParams.get("status") as OrderStatus | null;
    const deliveryType = req.nextUrl.searchParams.get("deliveryType") as DeliveryType | null;
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const needsAttention = req.nextUrl.searchParams.get("needsAttention");

    const items = await prisma.order.findMany({
      where: {
        status: status || undefined,
        deliveryType: deliveryType || undefined,
        needsAttention: needsAttention === "true" ? true : undefined,
        OR: q
          ? [
              { orderNo: { contains: q } },
              { guestEmail: { contains: q } },
              { user: { email: { contains: q } } },
            ]
          : undefined,
      },
      orderBy: { createdAt: "desc" },
      take: 150,
      include: {
        user: { select: { email: true, nickname: true, role: true, vipLevel: true } },
        agent: { select: { email: true, affCode: true, role: true, vipLevel: true } },
        superAgent: { select: { email: true, affCode: true, vipLevel: true } },
        sku: {
          select: {
            id: true,
            name: true,
            product: { select: { name: true, slug: true, supplierConfig: true } },
          },
        },
        payments: true,
        commissions: {
          include: {
            agent: { select: { email: true, affCode: true, role: true, vipLevel: true } },
          },
        },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
