import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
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

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请选择二维码图片文件" }, { status: 400 });
    }
    const ext = ALLOWED_EXT[file.type];
    if (!ext) {
      return NextResponse.json({ error: "仅支持 PNG / JPG / WEBP 图片" }, { status: 400 });
    }
    if (file.size > 3 * 1024 * 1024) {
      return NextResponse.json({ error: "图片不能超过 3MB" }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const detectedExt = detectImageExtByMagicBytes(bytes);
    if (!detectedExt || detectedExt !== ext) {
      return NextResponse.json(
        { error: "图片文件头校验失败，请上传真实的 PNG / JPG / WEBP 图片" },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const filename = `remote-qr-${crypto.randomBytes(8).toString("hex")}.${detectedExt}`;
    await writeFile(path.join(uploadDir, filename), bytes);

    const qrCodeUrl = `/uploads/${filename}`;
    await setSetting("remoteSetup", { qrCodeUrl });
    await writeAdminLog({
      userId: admin.id,
      action: "REMOTE_QR_UPLOAD",
      target: qrCodeUrl,
      ip: getClientIp(req),
    });

    return NextResponse.json({ qrCodeUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
