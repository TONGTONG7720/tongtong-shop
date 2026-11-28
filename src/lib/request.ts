import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthError } from "@/server/auth";
import { OrderError } from "@/server/orders";
import { PricingError } from "@/server/pricing";
import { WithdrawalError } from "@/server/withdrawals";

function sanitizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let candidate = raw.split(",")[0]?.trim() ?? "";
  if (!candidate) return null;

  // Strip optional port suffix from IPv4 addresses (e.g. "1.2.3.4:5678")
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.replace(/:\d+$/, "");
  }

  if (candidate.length > 64 || !/^[0-9a-fA-F:.]+$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function getClientIp(req: NextRequest): string {
  return (
    sanitizeIpCandidate(req.headers.get("cf-connecting-ip")) ??
    sanitizeIpCandidate(req.headers.get("x-forwarded-for")) ??
    sanitizeIpCandidate(req.headers.get("x-real-ip")) ??
    "127.0.0.1"
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  if (err instanceof OrderError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  if (err instanceof PricingError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
  }
  if (err instanceof WithdrawalError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
  }
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: err.issues[0]?.message || "请求参数不合法",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json(
      { error: "请求体格式无效", code: "BAD_JSON" },
      { status: 400 }
    );
  }

  console.error("[API Error]", err);
  const message =
    process.env.NODE_ENV === "production"
      ? "服务暂时繁忙，请稍后再试"
      : err instanceof Error
        ? err.message
        : "服务器内部错误";

  return NextResponse.json(
    { error: message, code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
