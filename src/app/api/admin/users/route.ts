import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole("ADMIN");
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const items = await prisma.user.findMany({
      where: q
        ? {
            OR: [{ email: { contains: q } }, { affCode: { contains: q } }, { nickname: { contains: q } }],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        status: true,
        affCode: true,
        vipLevel: true,
        totalSalesVolume: true,
        referrerId: true,
        referrer: { select: { email: true, affCode: true } },
        parentAgentId: true,
        parentAgent: { select: { email: true, affCode: true } },
        customCommissionRate: true,
        commissionBalance: true,
        createdAt: true,
        _count: { select: { orders: true, referrals: true } },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
