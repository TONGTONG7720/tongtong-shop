import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { authenticateUser, createSession } from "@/server/auth";
import { checkRateLimit, verifyTurnstile } from "@/server/ratelimit";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`login:ip:${ip}`, 15, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "登录尝试过于频繁，请稍后再试" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const emailKey = body.email.trim().toLowerCase();
    const emailRl = await checkRateLimit(`login:email:${emailKey}`, 8, 600);
    if (!emailRl.allowed) {
      return NextResponse.json({ error: "该账号登录尝试过多，请 10 分钟后再试" }, { status: 429 });
    }

    const tsOk = await verifyTurnstile(body.turnstileToken, ip);
    if (!tsOk) {
      return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
    }

    const user = await authenticateUser(body.email, body.password);
    await createSession(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        role: user.role,
        affCode: user.affCode,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
