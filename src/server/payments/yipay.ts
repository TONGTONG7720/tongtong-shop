import crypto from "crypto";
import type { YipaySettings } from "@/server/settings";

export function buildYipaySign(
  params: Record<string, string | number | null | undefined>,
  key: string
): string {
  const filteredKeys = Object.keys(params)
    .filter((k) => {
      if (k === "sign" || k === "sign_type") return false;
      const val = params[k];
      return val !== undefined && val !== null && String(val) !== "";
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const query = filteredKeys.map((k) => `${k}=${params[k]}`).join("&");
  return crypto.createHash("md5").update(`${query}${key}`).digest("hex").toLowerCase();
}

export function verifyYipaySign(
  params: Record<string, string | number | null | undefined>,
  key: string
): boolean {
  const incoming = typeof params.sign === "string" ? params.sign.toLowerCase() : "";
  if (!incoming || !key) return false;
  const expected = buildYipaySign(params, key);
  if (incoming.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(incoming), Buffer.from(expected));
}

export function buildYipaySubmitUrl(params: {
  orderNo: string;
  name: string;
  money: string;
  type: "alipay" | "wxpay";
  appUrl: string;
  config: YipaySettings;
}): { actionUrl: string; fields: Record<string, string> } {
  const base = params.config.gatewayUrl.replace(/\/+$/, "");
  const appBase = params.appUrl.replace(/\/+$/, "");
  const payload: Record<string, string> = {
    pid: params.config.pid,
    type: params.type,
    out_trade_no: params.orderNo,
    notify_url: `${appBase}/api/pay/yipay/notify`,
    return_url: `${appBase}/api/pay/yipay/return`,
    name: params.name.slice(0, 120),
    money: params.money,
  };
  const sign = buildYipaySign(payload, params.config.key);
  return {
    actionUrl: `${base}/submit.php`,
    fields: {
      ...payload,
      sign,
      sign_type: "MD5",
    },
  };
}

export async function testYipayConnection(
  config: Partial<YipaySettings>
): Promise<{ ok: boolean; message: string }> {
  const gatewayUrl = (config.gatewayUrl ?? "").trim().replace(/\/+$/, "");
  const pid = (config.pid ?? "").trim();
  const key = (config.key ?? "").trim();

  if (!gatewayUrl || !pid || !key) {
    return {
      ok: false,
      message: "请先填写易支付网关地址、商户 PID 和 32 位 MD5 密钥",
    };
  }
  if (!/^https?:\/\//i.test(gatewayUrl)) {
    return { ok: false, message: "网关地址须以 http:// 或 https:// 开头" };
  }
  if (key.length > 64 || key.includes("BEGIN") || key.startsWith("MII")) {
    return {
      ok: false,
      message:
        "检测到您填入的似乎是 V2 RSA 密钥；当前网关使用 V1 接口（submit.php），请在 pay.mars-coder.cn 商户后台「个人资料 -> API信息」复制 32 位 MD5 商户密钥",
    };
  }

  try {
    const queryUrl = `${gatewayUrl}/api.php?act=query&pid=${encodeURIComponent(pid)}&key=${encodeURIComponent(key)}`;
    const res = await fetch(queryUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        message: `网关响应格式异常（HTTP ${res.status}），请确认网关地址是否正确`,
      };
    }

    if (Number(data.code) === 1) {
      const stateLabel = Number(data.active) === 1 ? "正常" : "未激活";
      return {
        ok: true,
        message: `易支付商户连接成功！商户状态：${stateLabel} · 账户余额：¥${String(data.money ?? "0.00")}`,
      };
    }

    const reason =
      typeof data.msg === "string" && data.msg.trim()
        ? data.msg.trim()
        : "请检查网关地址、商户 PID 与 32 位 MD5 密钥";
    return { ok: false, message: `连接失败：${reason}` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? `请求易支付网关失败：${err.message}` : "请求易支付网关超时或失败",
    };
  }
}

export async function queryYipayOrder(
  config: YipaySettings,
  orderNo: string
): Promise<
  | { paid: true; tradeNo: string; money: string; type: string; raw: Record<string, unknown> }
  | { paid: false }
> {
  const gatewayUrl = config.gatewayUrl.trim().replace(/\/+$/, "");
  const pid = config.pid.trim();
  const key = config.key.trim();
  if (!gatewayUrl || !pid || !key || !orderNo) {
    return { paid: false };
  }

  try {
    const url = `${gatewayUrl}/api.php?act=order&pid=${encodeURIComponent(pid)}&key=${encodeURIComponent(key)}&out_trade_no=${encodeURIComponent(orderNo)}`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { paid: false };
    const data = (await res.json()) as Record<string, unknown>;
    if (
      Number(data.code) === 1 &&
      Number(data.status) === 1 &&
      data.trade_no &&
      data.money
    ) {
      return {
        paid: true,
        tradeNo: String(data.trade_no),
        money: String(data.money),
        type: typeof data.type === "string" && data.type ? data.type : "alipay",
        raw: data,
      };
    }
    return { paid: false };
  } catch {
    return { paid: false };
  }
}
