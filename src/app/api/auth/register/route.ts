import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import {
  AFF_COOKIE_NAME,
  AGENT_INVITE_COOKIE_NAME,
  createSession,
  registerUser,
  verifyEmailVerificationCode,
} from "@/server/auth";
import { checkRateLimit, verifyTurnstile } from "@/server/ratelimit";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
  nickname: z.string().max(40).optional(),
  code: z.string().min(4).max(10),
  agentInviteCode: z.string().max(32).optional(),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`register:ip:${ip}`, 10, 3600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "注册操作过于频繁" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const tsOk = await verifyTurnstile(body.turnstileToken, ip);
    if (!tsOk) {
      return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
    }

    const codeValid = await verifyEmailVerificationCode({
      email: body.email,
      code: body.code,
      purpose: "REGISTER",
    });
    if (!codeValid) {
      return NextResponse.json({ error: "验证码错误或已过期" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const affCodeCookie = cookieStore.get(AFF_COOKIE_NAME)?.value ?? null;
    const agentInviteCookie = cookieStore.get(AGENT_INVITE_COOKIE_NAME)?.value ?? null;

    const user = await registerUser({
      email: body.email,
      password: body.password,
      nickname: body.nickname,
      affCodeCookie,
      agentInviteCode: body.agentInviteCode || agentInviteCookie,
    });

    await createSession(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        role: user.role,
        affCode: user.affCode,
        vipLevel: user.vipLevel,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
