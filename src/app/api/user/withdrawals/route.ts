import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/request";
import { requireUser } from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";
import { requestWithdrawal } from "@/server/withdrawals";

const schema = z.object({
  amount: z.union([z.number().positive(), z.string().min(1)]),
  alipayAccount: z.string().min(3).max(120),
  realName: z.string().min(1).max(60),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const rl = await checkRateLimit(`user:withdraw:${user.id}`, 6, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "提现申请过于频繁，请稍后再试" }, { status: 429 });
    }
    const body = schema.parse(await req.json());
    const w = await requestWithdrawal({
      userId: user.id,
      amount: body.amount,
      alipayAccount: body.alipayAccount,
      realName: body.realName,
    });
    return NextResponse.json({
      id: w.id,
      amount: w.amount.toString(),
      status: w.status,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
