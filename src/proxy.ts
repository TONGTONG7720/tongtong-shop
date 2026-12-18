import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { AFF_COOKIE_NAME, AGENT_INVITE_COOKIE_NAME } from "./server/auth";
import {
  isBlockedExploitPath,
  isCrossSiteCsrfRequest,
  isMaliciousScannerUa,
} from "./server/security";

const intlMiddleware = createMiddleware(routing);

const EDGE_MAX_KEYS = 8_000;
const edgeBurstMap = new Map<string, { count: number; expiresAt: number }>();

function getProxyIp(request: NextRequest): string {
  const candidates = [
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-forwarded-for"),
    request.headers.get("x-real-ip"),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    let ip = raw.split(",")[0]?.trim() ?? "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
      ip = ip.replace(/:\d+$/, "");
    }
    if (ip && ip.length <= 64 && /^[0-9a-fA-F:.]+$/.test(ip)) {
      return ip;
    }
  }
  return "127.0.0.1";
}

function checkEdgeBurstLimit(
  key: string,
  limit: number,
  windowSeconds: number
): { allowed: boolean; resetIn: number } {
  const now = Date.now();
  if (edgeBurstMap.size >= EDGE_MAX_KEYS) {
    for (const [k, v] of edgeBurstMap.entries()) {
      if (v.expiresAt <= now) edgeBurstMap.delete(k);
    }
    while (edgeBurstMap.size >= EDGE_MAX_KEYS) {
      const oldest = edgeBurstMap.keys().next().value;
      if (!oldest) break;
      edgeBurstMap.delete(oldest);
    }
  }

  const entry = edgeBurstMap.get(key);
  if (!entry || entry.expiresAt <= now) {
    edgeBurstMap.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, resetIn: windowSeconds };
  }

  entry.count += 1;
  return {
    allowed: entry.count <= limit,
    resetIn: Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)),
  };
}

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // 1. 阻断常见扫描探针路径与敏感后缀
  if (isBlockedExploitPath(pathname)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // 2. 生产环境禁止直接拉取 SourceMap
  if (process.env.NODE_ENV === "production" && pathname.endsWith(".map")) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // 3. 拦截已知自动化漏洞扫描器 User-Agent
  if (isMaliciousScannerUa(request.headers.get("user-agent"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // 4. 静态资源快速放行（非 API）
  if (
    pathname.startsWith("/uploads/") ||
    (/\.(png|jpe?g|gif|webp|svg|ico|txt|xml|woff2?|ttf|css|js|map)$/i.test(pathname) &&
      !pathname.startsWith("/api/"))
  ) {
    return NextResponse.next();
  }

  // 5. API 全局跨站 CSRF 防护与边缘突发限流
  if (pathname.startsWith("/api/")) {
    if (
      isCrossSiteCsrfRequest({
        method: request.method,
        pathname,
        origin: request.headers.get("origin"),
        secFetchSite: request.headers.get("sec-fetch-site"),
        host: request.headers.get("host"),
        forwardedHost: request.headers.get("x-forwarded-host"),
        appUrl: process.env.APP_URL,
      })
    ) {
      return NextResponse.json(
        { error: "非法跨站请求已拦截", code: "CSRF_BLOCKED" },
        { status: 403 }
      );
    }

    if (
      process.env.DISABLE_RATE_LIMIT !== "1" &&
      pathname !== "/api/pay/qr/webhook"
    ) {
      const ip = getProxyIp(request);
      const isMutation =
        request.method === "POST" ||
        request.method === "PUT" ||
        request.method === "PATCH" ||
        request.method === "DELETE";
      const burst = checkEdgeBurstLimit(
        `${isMutation ? "w" : "r"}:${ip}`,
        isMutation ? 80 : 240,
        60
      );
      if (!burst.allowed) {
        return NextResponse.json(
          { error: "请求过于频繁，请稍后再试", code: "RATE_LIMITED" },
          {
            status: 429,
            headers: { "Retry-After": String(burst.resetIn) },
          }
        );
      }
    }
  }

  const rawAff = searchParams.get("aff")?.trim();
  const affCode = rawAff && /^[A-Za-z0-9_-]{2,24}$/.test(rawAff) ? rawAff : null;
  const rawInvite = searchParams.get("agentInvite")?.trim();
  const agentInviteCode =
    rawInvite && /^[A-Za-z0-9_-]{2,24}$/.test(rawInvite) ? rawInvite : null;

  function attachAttributionCookies(res: NextResponse) {
    if (affCode) {
      res.cookies.set(AFF_COOKIE_NAME, affCode.toUpperCase(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }
    if (agentInviteCode) {
      res.cookies.set(AGENT_INVITE_COOKIE_NAME, agentInviteCode.toUpperCase(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
    }
  }

  // Admin, Agent, Pay, API routes skip next-intl routing, but still record ?aff= / ?agentInvite= if present
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/agent") ||
    pathname.startsWith("/pay")
  ) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    attachAttributionCookies(res);
    return res;
  }

  const response = intlMiddleware(request);
  attachAttributionCookies(response);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico).*)"],
};
