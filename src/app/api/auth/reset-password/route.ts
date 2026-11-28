import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { hashPassword, verifyEmailVerificationCode } from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";

const schema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(10),
  newPassword: z.string().min(6).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`reset:ip:${ip}`, 10, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "操作过于频繁" }, { status: 429 });
    }

    const body = schema.parse(await req.json());
    const ok = await verifyEmailVerificationCode({
      email: body.email,
      code: body.code,
      purpose: "RESET_PASSWORD",
    });
    if (!ok) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    const passwordHash = await hashPassword(body.newPassword);
    const email = body.email.trim().toLowerCase();
    const res = await prisma.user.updateMany({
      where: { email },
      data: { passwordHash },
    });
    if (res.count === 0) {
      return NextResponse.json({ error: "账号不存在" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
