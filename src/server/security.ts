import { AuthError } from "@/server/auth";

export type AllowedImageExt = "png" | "jpg" | "webp";

/**
 * 通过二进制文件头魔数（Magic Bytes）识别真实图片类型，防止伪造 MIME / 上传恶意脚本。
 */
export function detectImageExtByMagicBytes(buf: Uint8Array): AllowedImageExt | null {
  if (buf.length >= 8) {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return "png";
    }
  }

  if (buf.length >= 3) {
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return "jpg";
    }
  }

  if (buf.length >= 12) {
    // WEBP: "RIFF" .... "WEBP"
    const isRiff =
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46;
    const isWebp =
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50;
    if (isRiff && isWebp) {
      return "webp";
    }
  }

  return null;
}

function isPrivateOrReservedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;

  const [a, b] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateOrReservedIpv6(host: string): boolean {
  const lower = host.toLowerCase();
  if (lower === "::1" || lower === "::" || lower === "0:0:0:0:0:0:0:1") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) {
    const mappedV4 = lower.slice("::ffff:".length);
    if (isPrivateOrReservedIpv4(mappedV4)) return true;
  }
  return false;
}

/**
 * 校验外部服务 URL（支付网关 / RPC / 上游），阻断内网及云元数据 SSRF 探测。
 */
export function assertSafeExternalUrl(
  rawUrl: string,
  allowDevLocalhost = process.env.NODE_ENV !== "production"
): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  // 云厂商元数据地址在任何环境一律禁止
  if (host === "169.254.169.254" || host === "metadata.google.internal") {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  if (allowDevLocalhost) {
    return;
  }

  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  // Docker 容器内部短主机名（如 mysql、redis、app、worker）无点号
  if (!host.includes(".") && !host.includes(":")) {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }

  if (isPrivateOrReservedIpv4(host) || isPrivateOrReservedIpv6(host)) {
    throw new AuthError("目标地址受安全策略限制", 400, "UNSAFE_URL");
  }
}

const EXPLOIT_PATH_PREFIX_RE =
  /^\/(\.env|\.git|\.svn|\.hg|\.DS_Store|wp-admin|wp-login|wp-includes|phpmyadmin|pma|actuator|vendor\/phpunit|cgi-bin)/i;
const EXPLOIT_EXT_RE =
  /\.(php|asp|aspx|jsp|cgi|env|sql|bak|old|orig|ini|log|sh)$/i;

export function isBlockedExploitPath(pathname: string): boolean {
  return EXPLOIT_PATH_PREFIX_RE.test(pathname) || EXPLOIT_EXT_RE.test(pathname);
}

const SCANNER_UA_RE =
  /(sqlmap|nikto|acunetix|nmap|masscan|zgrab|nuclei|dirbuster|gobuster|wfuzz|havij|nessus|openvas|appscan|xray)/i;

export function isMaliciousScannerUa(ua: string | null): boolean {
  if (!ua) return false;
  return SCANNER_UA_RE.test(ua);
}

export function isCrossSiteCsrfRequest(params: {
  method: string;
  pathname: string;
  origin: string | null;
  secFetchSite: string | null;
  host: string | null;
  forwardedHost: string | null;
  appUrl?: string;
}): boolean {
  const method = params.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return false;
  }

  // 第三方支付平台回调（易支付服务器通知 / 同步跳转）允许跨站提交
  if (
    params.pathname === "/api/pay/yipay/notify" ||
    params.pathname === "/api/pay/yipay/return"
  ) {
    return false;
  }

  const allowedHosts = new Set<string>();
  const addHost = (raw: string | null | undefined) => {
    if (!raw) return;
    const first = raw.split(",")[0]?.trim().toLowerCase();
    if (first) allowedHosts.add(first);
  };

  addHost(params.forwardedHost);
  addHost(params.host);
  if (params.appUrl) {
    try {
      allowedHosts.add(new URL(params.appUrl).host.toLowerCase());
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (params.origin) {
    if (params.origin === "null") {
      return true;
    }
    let originHost = "";
    try {
      originHost = new URL(params.origin).host.toLowerCase();
    } catch {
      return true;
    }
    if (!originHost) return true;
    if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
      return true;
    }
    return false;
  }

  if (params.secFetchSite?.toLowerCase() === "cross-site") {
    return true;
  }

  return false;
}
