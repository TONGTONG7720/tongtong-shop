import { NextResponse } from "next/server";
import { destroySession, getCurrentUser } from "@/server/auth";

export async function POST() {
  await destroySession();
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      affCode: user.affCode,
      vipLevel: user.vipLevel,
      totalSalesVolume: user.totalSalesVolume.toString(),
      parentAgentId: user.parentAgentId,
      emailVerified: user.emailVerified,
      customCommissionRate: user.customCommissionRate?.toString() ?? null,
      commissionBalance: user.commissionBalance.toString(),
      createdAt: user.createdAt.toISOString(),
    },
  });
}
