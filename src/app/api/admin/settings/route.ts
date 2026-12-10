import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import {
  DEFAULT_SETTINGS,
  getAllSettings,
  setSetting,
  type SettingKey,
} from "@/server/settings";

const updateSchema = z.object({
  key: z.enum([
    "site",
    "pricing",
    "yipay",
    "mockPay",
    "cryptoPay",
    "smtp",
    "newapi",
    "bots",
    "affiliate",
    "security",
    "remoteSetup",
  ]),
  value: z.record(z.string(), z.unknown()),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const settings = await getAllSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const body = updateSchema.parse(await req.json());
    const key = body.key as SettingKey;
    if (!(key in DEFAULT_SETTINGS)) {
      return NextResponse.json({ error: "未知配置项" }, { status: 400 });
    }
    const updated = await setSetting(key, body.value as never);
    await writeAdminLog({
      userId: admin.id,
      action: "SETTING_UPDATE",
      target: key,
      ip: getClientIp(req),
    });
    return NextResponse.json({ key, value: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
