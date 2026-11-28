import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { testNewApiConnection } from "@/server/newapi";
import { notifyTelegram, notifyWecom, sendMail } from "@/server/notify";
import { testCryptoPayConnection } from "@/server/payments/crypto";
import { testYipayConnection } from "@/server/payments/yipay";
import { assertSafeExternalUrl } from "@/server/security";
import { getSetting } from "@/server/settings";

const schema = z.object({
  type: z.enum(["smtp", "newapi", "telegram", "wecom", "yipay", "cryptoPay"]),
  toEmail: z.string().email().optional(),
  draft: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = schema.parse(await req.json());

    if (body.type === "smtp") {
      const target = body.toEmail || admin.email;
      const res = await sendMail({
        to: target,
        subject: "AI Hub 商店 SMTP 测试邮件",
        html: "<p>这是一封来自管理后台的 SMTP 测试邮件，配置正常。</p>",
      });
      if (!res.sent) {
        return NextResponse.json({ ok: false, message: "SMTP 未启用或配置不完整" }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: `测试邮件已发送至 ${target}` });
    }

    if (body.type === "newapi") {
      const cfg = await getSetting("newapi");
      const res = await testNewApiConnection(cfg);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    if (body.type === "telegram") {
      const ok = await notifyTelegram("✅ AI Hub 商店 Telegram 机器人通知测试成功");
      return NextResponse.json(
        { ok, message: ok ? "Telegram 测试消息发送成功" : "Telegram 发送失败，请检查 Token/ChatId" },
        { status: ok ? 200 : 400 }
      );
    }

    if (body.type === "yipay") {
      const saved = await getSetting("yipay");
      const merged = {
        ...saved,
        gatewayUrl:
          typeof body.draft?.gatewayUrl === "string"
            ? body.draft.gatewayUrl
            : saved.gatewayUrl,
        pid: typeof body.draft?.pid === "string" ? body.draft.pid : saved.pid,
        key: typeof body.draft?.key === "string" ? body.draft.key : saved.key,
      };
      if (merged.gatewayUrl?.trim()) {
        assertSafeExternalUrl(merged.gatewayUrl);
      }
      const res = await testYipayConnection(merged);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    if (body.type === "cryptoPay") {
      const saved = await getSetting("cryptoPay");
      const merged = {
        ...saved,
        ...(body.draft ?? {}),
      };
      if (typeof merged.bscRpcUrl === "string" && merged.bscRpcUrl.trim()) {
        assertSafeExternalUrl(merged.bscRpcUrl);
      }
      const res = await testCryptoPayConnection(merged);
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    const ok = await notifyWecom("✅ AI Hub 商店企业微信机器人通知测试成功");
    return NextResponse.json(
      { ok, message: ok ? "企业微信测试消息发送成功" : "企业微信发送失败，请检查 Webhook" },
      { status: ok ? 200 : 400 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
