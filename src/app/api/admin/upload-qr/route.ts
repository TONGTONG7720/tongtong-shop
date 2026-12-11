import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, handleApiError } from "@/lib/request";
import { requireRole } from "@/server/auth";
import { writeAdminLog } from "@/server/admin-log";
import { detectImageExtByMagicBytes } from "@/server/security";
import { setSetting } from "@/server/settings";

const ALLOWED_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const VALID_SLOTS = new Set(["remote", "alipay", "wxpay"]);

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const form = await req.formData();
    const rawSlot = form.get("slot");
    const slot = typeof rawSlot === "string" && rawSlot.trim() ? rawSlot.trim() : "remote";
    if (!VALID_SLOTS.has(slot)) {
      return NextResponse.json({ error: "不支持的二维码类型槽位" }, { status: 400 });
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请选择二维码图片文件" }, { status: 400 });
    }
    const ext = ALLOWED_EXT[file.type];
    if (!ext) {
      return NextResponse.json({ error: "仅支持 PNG / JPG / WEBP 图片" }, { status: 400 });
    }
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: "图片不能超过 2MB" }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const detectedExt = detectImageExtByMagicBytes(bytes);
    if (!detectedExt || detectedExt !== ext) {
      return NextResponse.json(
        { error: "图片文件头校验失败，请上传真实的 PNG / JPG / WEBP 图片" },
        { status: 400 }
      );
    }

    const assetKey = `qr_asset_${slot}`;
    await prisma.setting.upsert({
      where: { key: assetKey },
      create: {
        key: assetKey,
        value: {
          mime: file.type,
          base64: bytes.toString("base64"),
          updatedAt: new Date().toISOString(),
        },
      },
      update: {
        value: {
          mime: file.type,
          base64: bytes.toString("base64"),
          updatedAt: new Date().toISOString(),
        },
      },
    });

    const qrCodeUrl = `/api/assets/qr/${slot}?v=${Date.now()}`;
    if (slot === "alipay") {
      await setSetting("qrPay", { alipayQrUrl: qrCodeUrl });
    } else if (slot === "wxpay") {
      await setSetting("qrPay", { wxpayQrUrl: qrCodeUrl });
    } else {
      await setSetting("remoteSetup", { qrCodeUrl });
    }

    await writeAdminLog({
      userId: admin.id,
      action: "QR_UPLOAD",
      target: `${slot}:${qrCodeUrl}`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ qrCodeUrl, slot });
  } catch (err) {
    return handleApiError(err);
  }
}
