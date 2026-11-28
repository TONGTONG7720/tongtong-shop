import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { sendEmailVerificationCode } from "@/server/auth";
import { verifySliderCaptcha } from "@/server/captcha";
import { verifyTurnstile } from "@/server/ratelimit";
import { getSetting } from "@/server/settings";

const sliderCaptchaSchema = z.object({
  id: z.string().min(1).max(128),
  offsetX: z.number().min(0).max(400),
  durationMs: z.number().min(0).max(300_000),
  trail: z.array(z.number().min(0).max(400)).max(500).optional(),
});

const schema = z.object({
  email: z.string().email(),
  purpose: z.enum(["REGISTER", "RESET_PASSWORD"]),
  turnstileToken: z.string().optional(),
  captcha: sliderCaptchaSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const ip = getClientIp(req);
    const security = await getSetting("security");

    if (security.turnstileEnabled && security.turnstileSecretKey) {
      const tsOk = await verifyTurnstile(body.turnstileToken, ip);
      if (!tsOk) {
        return NextResponse.json(
          { error: "人机验证失败，请重新完成校验", code: "CAPTCHA_FAILED" },
          { status: 400 }
        );
      }
    } else if (security.captchaEnabled) {
      const captchaResult = await verifySliderCaptcha(body.captcha);
      if (!captchaResult.ok) {
        return NextResponse.json(
          {
            error: "请先完成滑动拼图人机验证",
            code: "CAPTCHA_FAILED",
            reason: captchaResult.reason,
          },
          { status: 400 }
        );
      }
    }

    const result = await sendEmailVerificationCode({
      email: body.email,
      purpose: body.purpose,
      ip,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
