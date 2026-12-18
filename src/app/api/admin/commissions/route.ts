import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const items = await prisma.commission.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        agent: { select: { email: true, affCode: true, role: true, vipLevel: true } },
        order: { select: { orderNo: true, totalAmount: true, status: true, orderPricingMode: true } },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
