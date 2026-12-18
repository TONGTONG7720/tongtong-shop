import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const VALID_SLOTS = new Set(["alipay", "wxpay", "remote"]);

function isValidQrSlot(slot: string): boolean {
  return VALID_SLOTS.has(slot) || /^agent_[a-zA-Z0-9_-]{6,64}$/.test(slot);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slot: string }> }
) {
  const { slot } = await params;
  if (!isValidQrSlot(slot)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const row = await prisma.setting.findUnique({
    where: { key: `qr_asset_${slot}` },
  });
  const val = row?.value as Record<string, unknown> | null | undefined;
  const mime = typeof val?.mime === "string" ? val.mime : "";
  const base64 = typeof val?.base64 === "string" ? val.base64 : "";

  if (!mime || !base64 || !mime.startsWith("image/")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const buffer = Buffer.from(base64, "base64");
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
