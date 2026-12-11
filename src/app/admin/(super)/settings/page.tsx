"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Check,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Mail,
  QrCode,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Button, Card, Input, Textarea } from "@/components/ui/primitives";

type SettingsMap = Record<string, Record<string, unknown>>;

const TABS = [
  { key: "site", label: "站点品牌", desc: "店铺名称、Logo 路径与页脚声明", icon: Globe },
  { key: "pricing", label: "自动加价与跟价", desc: "默认利润加价比例、定时跟价频率与防错价保护", icon: TrendingUp },
  { key: "remoteSetup", label: "远程协助 / 二维码", desc: "免费 1v1 远程装机二维码与文案", icon: QrCode },
  { key: "qrPay", label: "自有收款码", desc: "0手续费支付宝 / 微信经营码与自动回调", icon: QrCode },
  { key: "cryptoPay", label: "加密货币 (USDT)", desc: "零手续费链上 USDT-TRC20 / BEP20 直收", icon: Coins },
  { key: "mockPay", label: "模拟支付", desc: "本地开发与演示用快速模拟支付开关", icon: Sparkles },
  { key: "smtp", label: "SMTP 邮件", desc: "自动发卡回执与验证码邮件发信服务", icon: Mail },
  { key: "newapi", label: "New-API 对接", desc: "实时生成中转额度兑换码接口配置", icon: KeyRound },
  { key: "bots", label: "TG / 企业微信", desc: "新订单、代充与低库存机器人推送", icon: Bell },
  { key: "affiliate", label: "推广与超时", desc: "返佣默认比例、冻结期、提现门槛", icon: Users },
  { key: "security", label: "安全与预警", desc: "防刷人机验证、前端防逆向保护与低库存阈值", icon: Shield },
] as const;

const FIELD_META: Record<
  string,
  { label: string; hint?: string; multiline?: boolean; secret?: boolean }
> = {
  // site
  name: { label: "店铺中文名称", hint: "展示在导航栏、页脚与独立登录页" },
  nameEn: { label: "店铺英文名称", hint: "切换至英文界面时展示" },
  logoUrl: { label: "Logo 图片地址", hint: "如 /logo.jpg 或完整 https 图片链接" },
  primaryColor: { label: "品牌主色值", hint: "Hex 色值，用于邮件或扩展强调" },
  accentColor: { label: "品牌辅助色值", hint: "Hex 色值" },
  footerDisclaimer: { label: "页脚免责声明（中文）", multiline: true },
  footerDisclaimerEn: { label: "页脚免责声明（英文）", multiline: true },
  // pricing
  autoMarkupEnabled: {
    label: "开启后台成本价自动加价",
    hint: "在商品管理填写进货参考价或成本价时，自动按下方利润率计算前台售价",
  },
  markupPercent: {
    label: "默认利润加价比例 (%)",
    hint: "例如填 5 表示 成本价 × 1.05（精确向上取整至 0.01 元，确保至少赚取该比例利润）",
  },
  autoSyncEnabled: {
    label: "开启后台定时自动跟价",
    hint: "后台 Worker 定期从 AI价网拉取最新有货低价并自动按默认利润率调整售价",
  },
  syncIntervalHours: {
    label: "自动跟价同步间隔（小时）",
    hint: "推荐 3 小时同步一次，兼顾时效与稳定性",
  },
  maxChangePercent: {
    label: "防错价波动熔断阈值 (%)",
    hint: "上游单次涨跌幅超过此比例（默认 50%）时自动跳过，避免异常标价或错配档位影响售价",
  },
  updateSupplierLinks: {
    label: "跟价时同步切换更低价货源店铺",
    hint: "开启后若同档位出现更低价且有货的新店铺，自动同步更新对应 SKU 的进货链接",
  },
  stockMonitorEnabled: {
    label: "开启实时货源库存自动巡检",
    hint: "后台 Worker 按设定间隔自动探测各 SKU 对应的上游店铺链接是否有货",
  },
  stockCheckIntervalMinutes: {
    label: "货源库存自动巡检间隔（分钟）",
    hint: "建议 5 分钟巡检一次，实时掌握上游店铺断货与补货动态",
  },
  autoSyncSkuStock: {
    label: "缺货规格自动同步限制前台下单",
    hint: "开启后，检测到上游明确「缺货」的规格会自动在前台显示暂时缺货并禁止提交订单（未探测/预订状态不拦截）",
  },
  // remoteSetup
  enabled: { label: "启用此模块功能", hint: "关闭后前台不再展示对应入口或功能" },
  title: { label: "主标题文案", hint: "展示在 /remote-setup 二维码落地页顶部" },
  subtitle: { label: "副标题介绍", multiline: true, hint: "突出「买会员免费帮搭环境」核心卖点" },
  wechatId: { label: "客服微信号 / 联系 ID", hint: "买家可在扫码页一键复制" },
  qrCodeUrl: { label: "二维码图片路径", hint: "上方直接上传图片后会自动回填此地址" },
  serviceHours: { label: "在线服务时间", hint: "如：每天 09:00 - 24:00 实时响应" },
  supportTools: { label: "支持的远程软件", hint: "如：ToDesk / 向日葵 / 腾讯会议" },
  note: { label: "加好友备注提醒", multiline: true, hint: "提示买家发送订单号加快核验" },
  // qrPay
  alipayEnabled: { label: "开启支付宝经营码收款" },
  alipayQrUrl: { label: "支付宝经营码图片路径", hint: "上方上传经营码后会自动回填此路径，也支持自定义 https 图片地址" },
  alipayAccountName: { label: "支付宝收款方核对名称（选填）", hint: "例如：*明 / 瞳瞳科技，展示在收银台供买家核对防骗" },
  wxpayEnabled: { label: "开启微信经营码收款" },
  wxpayQrUrl: { label: "微信经营码图片路径", hint: "上方上传经营码后会自动回填此路径，也支持自定义 https 图片地址" },
  wxpayAccountName: { label: "微信收款方核对名称（选填）", hint: "例如：**店，展示在收银台供买家核对" },
  offsetMode: {
    label: "同金额撞单微调方向",
    hint: "同时有多笔相同金额订单待支付时，系统自动微调分位实付金额防撞单（单人下单默认不微调）",
  },
  maxOffsetCents: {
    label: "最大并发尾数浮动范围（分）",
    hint: "建议 20（即最多 ±0.20 元浮动，支持同金额同渠道最多 40+ 并发同时扫码）",
  },
  webhookEnabled: {
    label: "开启手机收款通知自动回调",
    hint: "开启后支持备用安卓机将「支付宝/微信到账通知」自动推送至下方 Webhook 秒核销；未开启则用后台「确认收款」",
  },
  webhookSecret: {
    label: "Webhook 自动回调通讯密钥",
    hint: "至少 12 位随机字符串，用于验证通知转发器请求或 V免签 MD5 签名",
    secret: true,
  },
  noticeText: { label: "收银台防风控提示文案", multiline: true },
  // cryptoPay
  usdtRate: {
    label: "USDT 折算汇率（1 USDT = 多少元人民币）",
    hint: "如填 7.2，则 ¥72 订单自动折算为约 10.0001 USDT（精确 4 位小数尾数防撞单）",
  },
  trc20Enabled: { label: "开启 USDT-TRC20（波场链）收款" },
  trc20Address: {
    label: "TRC20 收款钱包地址",
    hint: "填您自己的波场地址（T 开头 34 位，绝无需填私钥；交易所充值地址亦可）",
  },
  trongridApiKey: {
    label: "TronGrid API Key（可选）",
    hint: "留空即可使用公共节点；高并发店铺建议去 trongrid.io 免费申请填入避免限流",
    secret: true,
  },
  bep20Enabled: { label: "开启 USDT-BEP20（BSC 币安智能链）收款" },
  bep20Address: {
    label: "BEP20 收款钱包地址",
    hint: "填您自己的 EVM/BSC 地址（0x 开头 42 位，手续费更低）",
  },
  bscRpcUrl: {
    label: "BSC RPC 节点地址",
    hint: "默认公共节点 https://bsc-rpc.publicnode.com（自动附带官方备用节点）",
  },
  // smtp
  host: { label: "SMTP 服务器地址", hint: "如 smtp.qq.com / smtp.exmail.qq.com" },
  port: { label: "SMTP 端口", hint: "SSL 通常为 465，STARTTLS 为 587" },
  secure: { label: "启用 SSL/TLS 加密连接" },
  user: { label: "发信账号邮箱" },
  pass: { label: "邮箱授权码 / 密码", secret: true },
  fromName: { label: "发件人展示名称" },
  fromEmail: { label: "发件人邮箱地址" },
  // newapi
  baseUrl: { label: "New-API 站点地址", hint: "如 https://api.example.com（末尾不带斜杠）" },
  accessToken: { label: "系统管理员 Access Token", secret: true },
  userId: { label: "管理员 User ID", hint: "用于 New-API-User 请求头，默认 1" },
  // bots
  telegramEnabled: { label: "开启 Telegram 机器人通知" },
  telegramBotToken: { label: "Telegram Bot Token", secret: true },
  telegramChatId: { label: "Telegram 接收 Chat ID" },
  wecomEnabled: { label: "开启企业微信群机器人通知" },
  wecomWebhookUrl: { label: "企业微信 Webhook URL", secret: true },
  // affiliate
  orderTimeoutMinutes: { label: "未支付订单自动关闭时间（分钟）" },
  freezeDays: { label: "推广佣金售后冻结天数（天）" },
  minWithdrawAmount: { label: "代理最低提现门槛（元）" },
  cookieDays: { label: "推广链接 Cookie 追踪有效期（天）" },
  defaultCommissionRate: { label: "默认返佣比例（小数）", hint: "如 0.1 表示 10%，0.15 表示 15%" },
  // security
  captchaEnabled: {
    label: "开启内置滑动人机验证",
    hint: "发送邮箱验证码前需完成拼图滑块校验（无需外部 Key，国内可用；若已配置 Turnstile 将优先使用）",
  },
  antiDebugEnabled: {
    label: "开启前台防逆向与防调试保护",
    hint: "拦截前台页面 F12 / Ctrl+U 查看源码 / 右键检查与图片拖拽（不影响输入框粘贴及后台管理页）",
  },
  turnstileEnabled: { label: "开启 Cloudflare Turnstile 人机验证" },
  turnstileSiteKey: { label: "Turnstile Site Key" },
  turnstileSecretKey: { label: "Turnstile Secret Key", secret: true },
  lowStockThreshold: { label: "卡密低库存预警阈值（张）", hint: "可用卡密 ≤ 此数量时在看板与侧栏告警" },
};

export default function AdminSettingsPage() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validInitialTab =
    initialTab && TABS.some((t) => t.key === initialTab) ? initialTab : "site";

  const [settings, setSettings] = React.useState<SettingsMap | null>(null);
  const [activeTab, setActiveTab] = React.useState<string>(validInitialTab);
  const [revealSecrets, setRevealSecrets] = React.useState<Record<string, boolean>>({});
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [runningPricing, setRunningPricing] = React.useState<
    "syncNow" | "recalcAll" | "checkStockNow" | null
  >(null);
  const [uploadingSlot, setUploadingSlot] = React.useState<"remote" | "alipay" | "wxpay" | null>(null);
  const [originUrl, setOriginUrl] = React.useState("");
  const [copiedWebhook, setCopiedWebhook] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");

  React.useEffect(() => {
    setOriginUrl(window.location.origin);
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
        else setErr(d.error || "无权访问");
      });
  }, []);

  function updateField(tab: string, field: string, value: unknown) {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            [tab]: {
              ...(prev[tab] ?? {}),
              [field]: value,
            },
          }
        : prev
    );
  }

  async function saveTab(tab: string) {
    if (!settings) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: tab, value: settings[tab] }),
      });
      const d = await res.json();
      if (res.ok) setMsg("配置已保存并自动刷新 Redis 缓存，前台即时生效");
      else setErr(d.error || "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function testIntegration(
    type: "smtp" | "newapi" | "telegram" | "wecom" | "qrPay" | "cryptoPay"
  ) {
    setTesting(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          draft: type === "qrPay" || type === "cryptoPay" ? settings?.[type] : undefined,
        }),
      });
      const d = await res.json();
      if (res.ok && d.ok) setMsg(d.message);
      else setErr(d.message || d.error || "连通测试失败");
    } finally {
      setTesting(false);
    }
  }

  async function runPricingAction(action: "syncNow" | "recalcAll" | "checkStockNow") {
    if (!settings) return;
    setRunningPricing(action);
    setMsg("");
    setErr("");
    try {
      const payload: Record<string, unknown> = { action };
      if (action === "recalcAll") {
        payload.markupPercent = Number(settings.pricing?.markupPercent ?? 5);
      }
      const res = await fetch("/api/admin/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (res.ok && d.ok) {
        if (d.pricing) {
          setSettings((prev) => (prev ? { ...prev, pricing: d.pricing } : prev));
        }
        setMsg(d.result?.summary || d.pricing?.lastSyncSummary || "定价任务执行完成");
      } else {
        setErr(d.error || "执行失败");
      }
    } finally {
      setRunningPricing(null);
    }
  }

  async function uploadQrSlot(slot: "remote" | "alipay" | "wxpay", file: File) {
    setUploadingSlot(slot);
    setMsg("");
    setErr("");
    try {
      const fd = new FormData();
      fd.append("slot", slot);
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-qr", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok && d.qrCodeUrl) {
        if (slot === "alipay") {
          updateField("qrPay", "alipayQrUrl", d.qrCodeUrl);
          setMsg("支付宝经营码已上传并持久生效");
        } else if (slot === "wxpay") {
          updateField("qrPay", "wxpayQrUrl", d.qrCodeUrl);
          setMsg("微信经营码已上传并持久生效");
        } else {
          updateField("remoteSetup", "qrCodeUrl", d.qrCodeUrl);
          setMsg(`微信二维码已上传生效：${d.qrCodeUrl}`);
        }
      } else {
        setErr(d.error || "上传失败");
      }
    } finally {
      setUploadingSlot(null);
    }
  }

  function generateWebhookSecret() {
    const buf = new Uint8Array(16);
    window.crypto.getRandomValues(buf);
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    updateField("qrPay", "webhookSecret", hex);
    setMsg("已生成 32 位随机 Webhook 通讯密钥，请点击「保存此页设置」生效");
  }

  if (err && !settings) return <p className="text-sm text-red-500">{err}</p>;
  if (!settings) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-48 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
        <div className="h-96 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]" />
      </div>
    );
  }

  const cur = settings[activeTab] ?? {};
  const activeTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">系统配置中心</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          全中文化参数面板，修改保存后自动刷新服务端与 Redis 缓存，无需重启项目。
        </p>
      </div>

      {/* 12-Col Settings Workbench (Vertical Nav + Config Form) */}
      <div className="grid gap-6 md:grid-cols-12 md:items-start">
        {/* Left Cols: Categorized Settings Navigation */}
        <Card className="p-2.5 md:col-span-4 xl:col-span-3 space-y-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setMsg("");
                  setErr("");
                }}
                className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? "bg-[#09090b] text-white shadow-sm dark:bg-white dark:text-[#09090b]"
                    : "text-zinc-600 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold">{t.label}</p>
                  <p
                    className={`mt-0.5 truncate text-[10px] ${
                      active ? "text-zinc-300 dark:text-zinc-600" : "text-zinc-400"
                    }`}
                  >
                    {t.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </Card>

        {/* Right Cols: Config Form */}
        <Card className="p-6 sm:p-7 space-y-6 md:col-span-8 xl:col-span-9">
          <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
            <h2 className="text-base font-extrabold">{activeTabMeta.label}</h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{activeTabMeta.desc}</p>
          </div>

          {/* Pricing Auto-Sync & Stock Monitor Summary Banner */}
          {activeTab === "pricing" && (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-xs leading-relaxed text-zinc-700 space-y-2 dark:text-zinc-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">
                  自动加价、跟价与货源库存巡检运行状态
                </p>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  最近跟价:{" "}
                  {cur.lastSyncAt
                    ? new Date(String(cur.lastSyncAt)).toLocaleString("zh-CN", {
                        timeZone: "Asia/Shanghai",
                        hour12: false,
                      })
                    : "尚未同步"}
                </span>
              </div>
              <p>{String(cur.lastSyncSummary || "尚未执行自动同步")}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/15 pt-2 text-[11px]">
                <span className="text-zinc-700 dark:text-zinc-200">
                  {String(cur.lastStockSummary || "尚未执行库存巡检")}
                </span>
                <span className="font-mono text-zinc-500 dark:text-zinc-400">
                  最近巡检:{" "}
                  {cur.lastStockCheckAt
                    ? new Date(String(cur.lastStockCheckAt)).toLocaleString("zh-CN", {
                        timeZone: "Asia/Shanghai",
                        hour12: false,
                      })
                    : "尚未巡检"}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                在「商品管理」编辑单条 SKU 时勾选「锁定此规格」，即可让该规格不参与自动跟价与全站批量重算。
              </p>
            </div>
          )}

          {/* Crypto Setup Tips Banner */}
          {activeTab === "cryptoPay" && (
            <div className="rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-4 text-xs leading-relaxed text-zinc-600 space-y-1.5 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300">
              <p className="font-bold text-[#09090b] dark:text-white">
                原生 USDT 零手续费链上自托管收款说明
              </p>
              <p>
                1. 全程仅使用您的 <strong className="text-[#09090b] dark:text-white">公开收款钱包地址</strong>，绝不保存任何私钥，买家转账直接进您自己钱包，0 平台抽成。
              </p>
              <p>
                2. 支持 <code className="font-mono font-semibold">USDT-TRC20</code>（T 开头波场地址）与{" "}
                <code className="font-mono font-semibold">USDT-BEP20</code>（0x 开头 BSC 地址）。系统自动分配 4 位小数唯一金额，收银台与后台 Worker 自动轮询公链确认并秒发卡密。
              </p>
            </div>
          )}

          {/* Dedicated Self-Hosted Business QR Upload & Webhook Studio */}
          {activeTab === "qrPay" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4 text-xs leading-relaxed text-zinc-700 space-y-1.5 dark:text-zinc-200">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">
                  0% 手续费自有经营码直收说明（支付宝经营码 + 微信经营码）
                </p>
                <p>
                  1. 款项直接进入您本人支付宝/微信账户，彻底省掉中间商 3%～8% 抽成。二维码安全存储于数据库，重新构建容器也不会丢失。
                </p>
                <p>
                  2. 并发下单自动微调分位实付金额防撞单；收到手机语音/通知到账后，可在「订单管理」点击<strong>「确认收款」</strong>一键放行，也可配合下方 Webhook 自动回调秒核销。
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      slot: "alipay" as const,
                      title: "支付宝经营码",
                      hint: "支持 PNG / JPG / WEBP（2MB 以内），上传后即时生效",
                      url: String(cur.alipayQrUrl ?? ""),
                    },
                    {
                      slot: "wxpay" as const,
                      title: "微信经营码",
                      hint: "支持微信收款商业版 / 经营收款码（2MB 以内）",
                      url: String(cur.wxpayQrUrl ?? ""),
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.slot}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-4 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="min-w-0 space-y-2">
                      <p className="text-xs font-bold text-[#09090b] dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">{item.hint}</p>
                      <label className="inline-flex items-center gap-2 rounded-full bg-[#09090b] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-[#09090b]">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingSlot === item.slot ? "上传中..." : `上传${item.title}`}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadQrSlot(item.slot, f);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {item.url ? (
                      <div className="shrink-0 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={item.title}
                          className="h-24 w-24 rounded-xl border border-black/10 bg-white p-1 object-contain shadow-xs"
                        />
                        <span className="mt-1 block font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                          已配置
                        </span>
                      </div>
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-dashed border-black/15 text-[11px] text-zinc-400 dark:border-white/15">
                        未上传
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-4 text-xs space-y-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#09090b] dark:text-white">
                    手机通知自动回调 Webhook 接口（可选）
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={generateWebhookSecret}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    生成随机 32 位密钥
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 break-all rounded-xl border border-black/[0.08] bg-white px-3 py-2 font-mono text-[11px] text-[#09090b] dark:border-white/10 dark:bg-[#0c0e15] dark:text-zinc-200">
                    {`${originUrl || "https://你的域名"}/api/pay/qr/webhook`}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${originUrl || window.location.origin}/api/pay/qr/webhook`
                      );
                      setCopiedWebhook(true);
                      setTimeout(() => setCopiedWebhook(false), 1800);
                    }}
                  >
                    {copiedWebhook ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        复制地址
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  安卓端使用 SmsForwarder / MacroDroid / Tasker 监听支付宝与微信收款通知后，请求头带{" "}
                  <code className="font-mono font-semibold">X-Webhook-Secret: 你的密钥</code> POST JSON{" "}
                  <code className="font-mono font-semibold">{`{"packageName":"...", "title":"...", "content":"..."}`}</code>{" "}
                  即可全自动按唯一尾数核销（也兼容 V免签 MD5 签名回调）。
                </p>
              </div>
            </div>
          )}

          {/* Dedicated QR Upload Studio Card for remoteSetup */}
          {activeTab === "remoteSetup" && (
            <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[0.03]">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#09090b] dark:text-white">
                  上传您的微信 / QQ 客服二维码图片
                </p>
                <p className="text-[11px] text-zinc-500">
                  支持 PNG / JPG / WEBP（3MB 以内），上传后自动替换前台 `/remote-setup` 展示的二维码。
                </p>
                <label className="inline-flex items-center gap-2 rounded-full bg-[#09090b] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-[#09090b]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingSlot === "remote" ? "正在上传..." : "选择并上传二维码图片"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadQrSlot("remote", f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {Boolean(cur.qrCodeUrl) && (
                <div className="shrink-0 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={String(cur.qrCodeUrl)}
                    alt="QR Preview"
                    className="h-28 w-28 rounded-2xl border border-black/10 bg-white p-1.5 object-contain shadow-sm"
                  />
                  <span className="mt-1 block font-mono text-[10px] text-zinc-400">当前生效</span>
                </div>
              )}
            </div>
          )}

          {/* Friendly Chinese Form Fields */}
          <div className="space-y-5">
            {Object.entries(cur)
              .filter(
                ([field]) =>
                  !(
                    activeTab === "pricing" &&
                    (field === "lastSyncAt" ||
                      field === "lastSyncSummary" ||
                      field === "lastStockCheckAt" ||
                      field === "lastStockSummary")
                  )
              )
              .map(([field, val]) => {
              const meta = FIELD_META[field] ?? { label: field };
              const isSecret =
                meta.secret ||
                field.toLowerCase().includes("pass") ||
                field.toLowerCase().includes("token") ||
                field.toLowerCase().includes("secret") ||
                field === "key";
              const revealed = Boolean(revealSecrets[`${activeTab}.${field}`]);

              if (typeof val === "boolean") {
                return (
                  <div
                    key={field}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-black/[0.06] bg-[#faf9f6] px-4 py-3.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#09090b] dark:text-white">
                        {meta.label}
                      </p>
                      {meta.hint && <p className="mt-0.5 text-[11px] text-zinc-500">{meta.hint}</p>}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={val}
                      onClick={() => updateField(activeTab, field, !val)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        val ? "bg-[#09090b] dark:bg-white" : "bg-black/15 dark:bg-white/15"
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform dark:bg-[#09090b] ${
                          val ? "translate-x-5.5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                );
              }

              return (
                <div key={field} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label className="text-xs font-bold text-[#09090b] dark:text-zinc-100">
                      {meta.label}
                    </label>
                    <span className="font-mono text-[10px] text-zinc-400">{field}</span>
                  </div>
                  {meta.hint && <p className="text-[11px] text-zinc-500">{meta.hint}</p>}
                  {field === "offsetMode" && activeTab === "qrPay" ? (
                    <select
                      value={String(val ?? "sub")}
                      onChange={(e) => updateField(activeTab, field, e.target.value)}
                      className="h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none transition-all focus:border-[#09090b] focus:bg-white dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100"
                    >
                      <option value="sub">sub（优先减分微调，如 ¥136.50 → ¥136.49）</option>
                      <option value="add">add（优先加分微调，如 ¥136.50 → ¥136.51）</option>
                    </select>
                  ) : typeof val === "number" ? (
                    <Input
                      type="number"
                      step="any"
                      className="font-mono"
                      value={val}
                      onChange={(e) => updateField(activeTab, field, Number(e.target.value))}
                    />
                  ) : meta.multiline ? (
                    <Textarea
                      rows={3}
                      value={String(val ?? "")}
                      onChange={(e) => updateField(activeTab, field, e.target.value)}
                    />
                  ) : isSecret ? (
                    <div className="relative flex items-center">
                      <Input
                        type={revealed ? "text" : "password"}
                        className="pr-10 font-mono"
                        value={String(val ?? "")}
                        onChange={(e) => updateField(activeTab, field, e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setRevealSecrets((p) => ({
                            ...p,
                            [`${activeTab}.${field}`]: !revealed,
                          }))
                        }
                        className="absolute right-3 text-zinc-400 hover:text-[#09090b] cursor-pointer dark:hover:text-white"
                      >
                        {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  ) : (
                    <Input
                      value={String(val ?? "")}
                      onChange={(e) => updateField(activeTab, field, e.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {msg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              {msg}
            </div>
          )}
          {err && (
            <div className="flex items-center justify-between rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
              <span>{err}</span>
              <button type="button" onClick={() => setErr("")} className="cursor-pointer">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Save & Test Integration Actions */}
          <div className="flex flex-wrap items-center gap-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
            <Button onClick={() => void saveTab(activeTab)} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "保存中..." : "保存此页设置"}
            </Button>
            {activeTab === "pricing" && (
              <>
                <Button
                  variant="outline"
                  disabled={runningPricing !== null}
                  onClick={() => void runPricingAction("syncNow")}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${runningPricing === "syncNow" ? "animate-spin" : ""}`}
                  />
                  {runningPricing === "syncNow" ? "同步中..." : "立即同步 AI价网低价"}
                </Button>
                <Button
                  variant="outline"
                  disabled={runningPricing !== null}
                  onClick={() => void runPricingAction("recalcAll")}
                >
                  <TrendingUp className="h-4 w-4" />
                  {runningPricing === "recalcAll" ? "重算中..." : "按当前利润率重算全站售价"}
                </Button>
                <Button
                  variant="outline"
                  disabled={runningPricing !== null}
                  onClick={() => void runPricingAction("checkStockNow")}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${runningPricing === "checkStockNow" ? "animate-spin" : ""}`}
                  />
                  {runningPricing === "checkStockNow" ? "巡检中..." : "立即巡检全站货源库存"}
                </Button>
              </>
            )}
            {activeTab === "qrPay" && (
              <Button variant="outline" disabled={testing} onClick={() => void testIntegration("qrPay")}>
                校验收款码与回调配置
              </Button>
            )}
            {activeTab === "cryptoPay" && (
              <Button
                variant="outline"
                disabled={testing}
                onClick={() => void testIntegration("cryptoPay")}
              >
                测试链上节点与地址
              </Button>
            )}
            {activeTab === "smtp" && (
              <Button variant="outline" disabled={testing} onClick={() => void testIntegration("smtp")}>
                发送测试邮件
              </Button>
            )}
            {activeTab === "newapi" && (
              <Button variant="outline" disabled={testing} onClick={() => void testIntegration("newapi")}>
                测试 New-API 连接
              </Button>
            )}
            {activeTab === "bots" && (
              <>
                <Button variant="outline" disabled={testing} onClick={() => void testIntegration("telegram")}>
                  测试 Telegram
                </Button>
                <Button variant="outline" disabled={testing} onClick={() => void testIntegration("wecom")}>
                  测试企业微信
                </Button>
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
