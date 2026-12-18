import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/request";
import { requireAgent } from "@/server/auth";
import { getAgentWithdrawalsData } from "@/server/agent-portal";
import { checkRateLimit } from "@/server/ratelimit";
import { requestWithdrawal } from "@/server/withdrawals";

const schema = z.object({
  amount: z.union([z.number().positive(), z.string().min(1)]),
  alipayAccount: z.string().trim().min(3).max(120),
  realName: z.string().trim().min(1).max(60),
});

export async function GET() {
  try {
    const agent = await requireAgent("AGENT");
    return NextResponse.json(await getAgentWithdrawalsData(agent));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const agent = await requireAgent("AGENT");
    const rl = await checkRateLimit(`user:withdraw:${agent.id}`, 6, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "提现申请过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const w = await requestWithdrawal({
      userId: agent.id,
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
