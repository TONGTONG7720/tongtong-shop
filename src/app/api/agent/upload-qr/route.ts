import { NextRequest, NextResponse } from "next/server";
import { Prisma, prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/request";
import { parseAgentConfig } from "@/lib/vip-tiers";
import { requireAgent } from "@/server/auth";
import { checkRateLimit } from "@/server/ratelimit";
import { detectImageExtByMagicBytes } from "@/server/security";

const ALLOWED_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  try {
    const agent = await requireAgent("AGENT");
    const rl = await checkRateLimit(`agent:upload-qr:${agent.id}`, 12, 600);
    if (!rl.allowed) {
      return NextResponse.json({ error: "上传过于频繁，请稍后再试" }, { status: 429 });
    }

    const form = await req.formData();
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

    const slot = `agent_${agent.id}`;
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
    const prev = parseAgentConfig(agent.agentConfig);
    const nextCfg = parseAgentConfig({
      ...prev,
      brand: {
        ...prev.brand,
        qrCodeUrl,
      },
    });

    await prisma.user.update({
      where: { id: agent.id },
      data: { agentConfig: nextCfg as unknown as Prisma.InputJsonValue },
    });

    return NextResponse.json({ qrCodeUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
