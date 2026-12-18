import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import type { PricingSettings } from "@/lib/supplier-sources";
import {
  DEFAULT_AGENT_SYSTEM_SETTINGS,
  normalizeVipTiers,
  type AgentSystemSettings,
} from "@/lib/vip-tiers";

export type { PricingSettings, AgentSystemSettings };

export interface SiteSettings {
  name: string;
  nameEn: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  footerDisclaimer: string;
  footerDisclaimerEn: string;
}

export interface QrPaySettings {
  enabled: boolean;
  alipayEnabled: boolean;
  alipayQrUrl: string;
  alipayAccountName: string;
  wxpayEnabled: boolean;
  wxpayQrUrl: string;
  wxpayAccountName: string;
  offsetMode: "sub" | "add";
  maxOffsetCents: number;
  webhookEnabled: boolean;
  webhookSecret: string;
  noticeText: string;
}

export interface MockPaySettings {
  enabled: boolean;
}

export interface CryptoPaySettings {
  enabled: boolean;
  usdtRate: number;
  trc20Enabled: boolean;
  trc20Address: string;
  trongridApiKey: string;
  bep20Enabled: boolean;
  bep20Address: string;
  bscRpcUrl: string;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
}

export interface NewApiSettings {
  baseUrl: string;
  accessToken: string;
  userId: string;
}

export interface BotsSettings {
  telegramEnabled: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  wecomEnabled: boolean;
  wecomWebhookUrl: string;
}

export interface AffiliateSettings {
  orderTimeoutMinutes: number;
  freezeDays: number;
  minWithdrawAmount: number;
  cookieDays: number;
  defaultCommissionRate: number;
}

export interface SecuritySettings {
  captchaEnabled: boolean;
  antiDebugEnabled: boolean;
  turnstileEnabled: boolean;
  turnstileSiteKey: string;
  turnstileSecretKey: string;
  lowStockThreshold: number;
}

export interface RemoteSetupSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  wechatId: string;
  qrCodeUrl: string;
  serviceHours: string;
  supportTools: string;
  note: string;
}

export interface AllSettings {
  site: SiteSettings;
  pricing: PricingSettings;
  qrPay: QrPaySettings;
  mockPay: MockPaySettings;
  cryptoPay: CryptoPaySettings;
  smtp: SmtpSettings;
  newapi: NewApiSettings;
  bots: BotsSettings;
  affiliate: AffiliateSettings;
  security: SecuritySettings;
  remoteSetup: RemoteSetupSettings;
  agentSystem: AgentSystemSettings;
}

export const DEFAULT_SETTINGS: AllSettings = {
  site: {
    name: "瞳瞳 super shop",
    nameEn: "瞳瞳 super shop",
    logoUrl: "/logo.jpg",
    primaryColor: "#D97757",
    accentColor: "#10A37F",
    footerDisclaimer: "本站与 OpenAI / Anthropic / Google 等无官方关联",
    footerDisclaimerEn: "Not affiliated with OpenAI / Anthropic / Google",
  },
  pricing: {
    autoMarkupEnabled: true,
    markupPercent: 5,
    autoSyncEnabled: true,
    syncIntervalHours: 3,
    maxChangePercent: 50,
    updateSupplierLinks: true,
    lastSyncAt: "",
    lastSyncSummary: "尚未执行自动同步",
    stockMonitorEnabled: true,
    stockCheckIntervalMinutes: 5,
    autoSyncSkuStock: true,
    lastStockCheckAt: "",
    lastStockSummary: "尚未执行库存巡检",
  },
  qrPay: {
    enabled: true,
    alipayEnabled: true,
    alipayQrUrl: "",
    alipayAccountName: "",
    wxpayEnabled: true,
    wxpayQrUrl: "",
    wxpayAccountName: "",
    offsetMode: "sub",
    maxOffsetCents: 20,
    webhookEnabled: false,
    webhookSecret: "",
    noticeText:
      "请使用对应 App 扫一扫支付，务必精确支付页面显示的实付金额，切勿填写任何备注信息。",
  },
  mockPay: {
    enabled: true,
  },
  cryptoPay: {
    enabled: false,
    usdtRate: 7.2,
    trc20Enabled: true,
    trc20Address: "",
    trongridApiKey: "",
    bep20Enabled: true,
    bep20Address: "",
    bscRpcUrl: "https://bsc-rpc.publicnode.com",
  },
  smtp: {
    enabled: false,
    host: "",
    port: 465,
    secure: true,
    user: "",
    pass: "",
    fromName: "AI Hub Store",
    fromEmail: "",
  },
  newapi: {
    baseUrl: "",
    accessToken: "",
    userId: "1",
  },
  bots: {
    telegramEnabled: false,
    telegramBotToken: "",
    telegramChatId: "",
    wecomEnabled: false,
    wecomWebhookUrl: "",
  },
  affiliate: {
    orderTimeoutMinutes: 15,
    freezeDays: 7,
    minWithdrawAmount: 50,
    cookieDays: 30,
    defaultCommissionRate: 0.1,
  },
  security: {
    captchaEnabled: true,
    antiDebugEnabled: true,
    turnstileEnabled: false,
    turnstileSiteKey: "",
    turnstileSecretKey: "",
    lowStockThreshold: 5,
  },
  remoteSetup: {
    enabled: true,
    title: "购会员免费 1 对 1 远程搭建 AI 环境",
    subtitle: "不会配节点、不会装 Claude Code / Codex CLI 或 API 环境变量？下单后扫码加好友，工程师免费远程帮你全部装好并测通，真正到手即用。",
    wechatId: "tongtong_ai_vip",
    qrCodeUrl: "",
    serviceHours: "每天 09:00 - 24:00 实时响应",
    supportTools: "ToDesk / 向日葵 / 腾讯会议",
    note: "添加好友请备注【订单号】或【远程搭建】，通过后立即安排远程安装调试。",
  },
  agentSystem: DEFAULT_AGENT_SYSTEM_SETTINGS,
};

export type SettingKey = keyof AllSettings;

const CACHE_PREFIX = "ai_shop:setting:";
const CACHE_TTL_SEC = 60;

function normalizeSettingValue<K extends SettingKey>(key: K, raw: AllSettings[K]): AllSettings[K] {
  if (key === "agentSystem") {
    const as = raw as AgentSystemSettings;
    return {
      ...DEFAULT_AGENT_SYSTEM_SETTINGS,
      ...as,
      vipTiers: normalizeVipTiers(as?.vipTiers),
    } as AllSettings[K];
  }
  return raw;
}

export async function getSetting<K extends SettingKey>(key: K): Promise<AllSettings[K]> {
  const cacheKey = `${CACHE_PREFIX}${key}`;
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return normalizeSettingValue(
        key,
        { ...DEFAULT_SETTINGS[key], ...JSON.parse(cached) } as AllSettings[K]
      );
    }
  } catch {
    // Fallback to DB if Redis is unavailable
  }

  const row = await prisma.setting.findUnique({ where: { key } });
  const merged = normalizeSettingValue(key, {
    ...DEFAULT_SETTINGS[key],
    ...((row?.value as Record<string, unknown> | undefined) ?? {}),
  } as AllSettings[K]);

  try {
    await redis.set(cacheKey, JSON.stringify(merged), "EX", CACHE_TTL_SEC);
  } catch {
    // Ignore cache write errors
  }

  return merged;
}

export async function getAllSettings(): Promise<AllSettings> {
  const keys = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
  const entries = await Promise.all(keys.map(async (k) => [k, await getSetting(k)] as const));
  return Object.fromEntries(entries) as unknown as AllSettings;
}

export async function setSetting<K extends SettingKey>(
  key: K,
  value: Partial<AllSettings[K]>
): Promise<AllSettings[K]> {
  const current = await getSetting(key);
  const next = { ...current, ...value } as AllSettings[K];
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: next as unknown as object },
    update: { value: next as unknown as object },
  });
  try {
    await redis.del(`${CACHE_PREFIX}${key}`);
  } catch {
    // Ignore
  }
  return next;
}

export async function clearSettingsCache(): Promise<void> {
  const keys = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
  try {
    await redis.del(...keys.map((k) => `${CACHE_PREFIX}${k}`));
  } catch {
    // Ignore
  }
}

export function isMockPayAvailable(mockPay: MockPaySettings): boolean {
  return process.env.NODE_ENV !== "production" && mockPay.enabled;
}
