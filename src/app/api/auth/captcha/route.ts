import { NextRequest, NextResponse } from "next/server";
import { getClientIp, handleApiError } from "@/lib/request";
import { createSliderCaptcha } from "@/server/captcha";
import { checkRateLimit } from "@/server/ratelimit";

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`captcha:init:${ip}`, 40, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "人机验证请求过于频繁，请稍后再试" },
        { status: 429 }
      );
    }

    const { challenge } = await createSliderCaptcha();
    return NextResponse.json(challenge, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
