import type { NewApiSettings } from "@/server/settings";

export interface NewApiRedemptionResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

export async function createNewApiRedemption(params: {
  config: NewApiSettings;
  name: string;
  quota: number;
  count: number;
}): Promise<string[]> {
  const base = params.config.baseUrl.replace(/\/+$/, "");
  if (!base || !params.config.accessToken) {
    throw new Error("NEWAPI_NOT_CONFIGURED");
  }

  const res = await fetch(`${base}/api/redemption/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.config.accessToken}`,
      "New-Api-User": params.config.userId || "1",
    },
    body: JSON.stringify({
      name: params.name,
      quota: params.quota,
      count: params.count,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`NEWAPI_HTTP_${res.status}: ${text.slice(0, 200)}`);
  }

  const json = (await res.json()) as NewApiRedemptionResponse;
  if (!json.success || !Array.isArray(json.data)) {
    throw new Error(json.message || "NEWAPI_INVALID_RESPONSE");
  }

  const codes = json.data
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "key" in item && typeof item.key === "string") {
        return item.key;
      }
      return "";
    })
    .filter(Boolean);

  if (codes.length === 0) {
    throw new Error("NEWAPI_EMPTY_CODES");
  }

  return codes;
}

export async function testNewApiConnection(config: NewApiSettings): Promise<{
  ok: boolean;
  message: string;
}> {
  const base = config.baseUrl.replace(/\/+$/, "");
  if (!base || !config.accessToken) {
    return { ok: false, message: "请先填写 New-API 地址和 Access Token" };
  }
  try {
    const res = await fetch(`${base}/api/redemption/?p=0&size=1`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "New-Api-User": config.userId || "1",
      },
    });
    const text = await res.text();
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: ${text.slice(0, 150)}` };
    }
    const json = JSON.parse(text) as { success?: boolean; message?: string };
    if (json.success === false) {
      return { ok: false, message: json.message || "鉴权失败" };
    }
    return { ok: true, message: "New-API 连接及鉴权成功" };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "连接失败" };
  }
}
