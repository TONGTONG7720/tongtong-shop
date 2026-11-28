"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  Cpu,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  MonitorSmartphone,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Terminal,
  ThumbsUp,
  X,
} from "lucide-react";
import { Link } from "@/i18n/navigation";

export interface FaqPreviewItem {
  id: string;
  title: string;
  titleEn: string;
  content: string;
  contentEn: string;
}

export interface TutorialPreviewItem {
  id: string;
  title: string;
  titleEn: string;
  content: string;
  contentEn: string;
}

type GuideId = "claude" | "codex" | "cursor" | "newapi";
type OsType = "unix" | "windows";
type FaqCategoryKey = "all" | "order" | "remote" | "account" | "affiliate";

interface QuickGuide {
  id: GuideId;
  name: string;
  tagline: string;
  taglineEn: string;
  badge: string;
  badgeEn: string;
  duration: string;
  durationEn: string;
  prereq: string;
  icon: typeof Terminal;
  steps: { title: string; titleEn: string; desc: string; descEn: string }[];
  unixCmd: string;
  windowsCmd: string;
  tip: string;
  tipEn: string;
}

const QUICK_GUIDES: QuickGuide[] = [
  {
    id: "claude",
    name: "Claude Code CLI",
    tagline: "终端级 AI 编程代理",
    taglineEn: "Agentic terminal coding CLI",
    badge: "最热门",
    badgeEn: "Popular",
    duration: "约 3 分钟",
    durationEn: "~3 min",
    prereq: "Node.js 18+",
    icon: Terminal,
    steps: [
      {
        title: "全局安装 Claude Code CLI",
        titleEn: "Install Claude Code globally",
        desc: "在终端执行 npm 安装命令，几秒完成二进制拉取。",
        descEn: "Run npm install in your terminal to pull the CLI package.",
      },
      {
        title: "写入中转地址与 API Key",
        titleEn: "Set Base URL & API Key",
        desc: "把本站购买并兑换得到的 sk- 密钥写入终端环境变量。",
        descEn: "Export your relay endpoint and sk- key from your order.",
      },
      {
        title: "进入项目目录直接启动",
        titleEn: "Launch inside your repo",
        desc: "运行 claude 即可自动读取代码库、改代码并执行命令。",
        descEn: "Run `claude` in any repo to inspect, edit, and run tests.",
      },
    ],
    unixCmd: `# 1. 安装 Claude Code CLI
npm install -g @anthropic-ai/claude-code

# 2. 配置中转端点与密钥（替换为你的 sk- 密钥）
export ANTHROPIC_BASE_URL="https://api.your-relay.com"
export ANTHROPIC_AUTH_TOKEN="sk-xxxxxxxxxxxxxxxxxxxx"

# 3. 进入项目并启动
cd your-project && claude`,
    windowsCmd: `# 1. 安装 Claude Code CLI
npm install -g @anthropic-ai/claude-code

# 2. 配置 PowerShell 环境变量（替换为你的 sk- 密钥）
$env:ANTHROPIC_BASE_URL="https://api.your-relay.com"
$env:ANTHROPIC_AUTH_TOKEN="sk-xxxxxxxxxxxxxxxxxxxx"

# 3. 进入项目并启动
cd your-project; claude`,
    tip: "不想自己配 Node、环境变量或代理？购会员免费送 1 对 1 远程帮你全部装通。",
    tipEn: "Don't want to wrestle with Node or proxy configs? Every plan includes free 1-on-1 remote setup.",
  },
  {
    id: "codex",
    name: "OpenAI Codex CLI",
    tagline: "GPT-6.2 Astra / Sol 官方命令行",
    taglineEn: "Official GPT-6.2 Astra Codex CLI",
    badge: "极速接入",
    badgeEn: "Fast",
    duration: "约 2 分钟",
    durationEn: "~2 min",
    prereq: "Codex v0.166+",
    icon: Cpu,
    steps: [
      {
        title: "安装最新版 Codex CLI (v0.166+)",
        titleEn: "Install Codex CLI (v0.166+)",
        desc: "通过 npm 安装最新版 @openai/codex，解锁 GPT-6.2 Astra 1.05M 上下文。",
        descEn: "Install @openai/codex@latest to unlock GPT-6.2 Astra & 1.05M context.",
      },
      {
        title: "配置官 Key 或 Plus / Work 账号直登",
        titleEn: "Set API Key or Sign in",
        desc: "支持直连 gpt-6.2-astra 官 Key，也支持本站购买 Plus/Team 账号登录。",
        descEn: "Works with gpt-6.2-astra API keys or direct Plus/Team login.",
      },
      {
        title: "启动 Astra 旗舰编程会话",
        titleEn: "Launch GPT-6.2 Astra session",
        desc: "运行 codex --model gpt-6.2-astra，自动跨文件排查并跑通测试。",
        descEn: "Run `codex --model gpt-6.2-astra` for multi-file edits & verification.",
      },
    ],
    unixCmd: `# 1. 安装/升级 Codex CLI（需 v0.166+ 以支持 GPT-6.2 Astra）
npm install -g @openai/codex@latest

# 2. 写入 OpenAI 端点与 API Key
export OPENAI_BASE_URL="https://api.your-relay.com/v1"
export OPENAI_API_KEY="sk-xxxxxxxxxxxxxxxxxxxx"

# 3. 使用旗舰 GPT-6.2 Astra 启动终端代理
codex --model gpt-6.2-astra "检查当前项目并修复 TypeScript 报错"`,
    windowsCmd: `# 1. 安装/升级 Codex CLI（需 v0.166+ 以支持 GPT-6.2 Astra）
npm install -g @openai/codex@latest

# 2. 写入 PowerShell 环境变量
$env:OPENAI_BASE_URL="https://api.your-relay.com/v1"
$env:OPENAI_API_KEY="sk-xxxxxxxxxxxxxxxxxxxx"

# 3. 使用旗舰 GPT-6.2 Astra 启动终端代理
codex --model gpt-6.2-astra "检查当前项目并修复 TypeScript 报错"`,
    tip: "Windows 终端如遇权限策略拦截或版本不兼容，可联系我们远程 3 分钟一键调通。",
    tipEn: "Hit a PowerShell policy block or CLI version issue? Ping us for a free 3-minute remote fix.",
  },
  {
    id: "cursor",
    name: "Cursor / VS Code AI",
    tagline: "IDE 编辑器模型直连配置",
    taglineEn: "IDE custom model & relay setup",
    badge: "新手推荐",
    badgeEn: "Beginner",
    duration: "约 2 分钟",
    durationEn: "~2 min",
    prereq: "Cursor / Cline / Roo",
    icon: Code2,
    steps: [
      {
        title: "打开编辑器 AI 设置面板",
        titleEn: "Open IDE Model Settings",
        desc: "在 Cursor Settings → Models 或 Cline 插件设置中找到 OpenAI Compatible。",
        descEn: "Navigate to Settings → Models or OpenAI Compatible provider.",
      },
      {
        title: "填入 Base URL 与 API Key",
        titleEn: "Paste Base URL & API Key",
        desc: "粘贴本站聚合中转地址与兑换生成的令牌，开启 Override Base URL。",
        descEn: "Paste your relay Base URL and key, then enable Override.",
      },
      {
        title: "勾选 2026 旗舰模型并验证连通",
        titleEn: "Select flagship models & Verify",
        desc: "添加 gpt-6.2-astra / claude-sonnet-5-5 / gemini-4-pro 并点击 Verify。",
        descEn: "Enable GPT-6.2 Astra, Claude 5.5 & Gemini 4 models and click Verify.",
      },
    ],
    unixCmd: `# Cursor / Cline / Roo Code 通用配置参数
Provider:   OpenAI Compatible
Base URL:   https://api.your-relay.com/v1
API Key:    sk-xxxxxxxxxxxxxxxxxxxx

# 推荐 2026 旗舰自定义模型 ID
- gpt-6.2-astra
- claude-sonnet-5-5
- claude-opus-5-5
- gemini-4-pro`,
    windowsCmd: `# Cursor / Cline / Roo Code 通用配置参数（Win 同用）
Provider:   OpenAI Compatible
Base URL:   https://api.your-relay.com/v1
API Key:    sk-xxxxxxxxxxxxxxxxxxxx

# 推荐 2026 旗舰自定义模型 ID
- gpt-6.2-astra
- claude-sonnet-5-5
- claude-opus-5-5
- gemini-4-pro`,
    tip: "支持同时配置多款模型自由切换，按量计费永不过期。",
    tipEn: "Switch seamlessly across Claude, GPT, and Gemini with non-expiring credits.",
  },
  {
    id: "newapi",
    name: "New-API 额度兑换",
    tagline: "付款秒出兑换码 · 一键充值",
    taglineEn: "Instant redemption code top-up",
    badge: "秒到账",
    badgeEn: "Instant",
    duration: "约 1 分钟",
    durationEn: "~1 min",
    prereq: "任意浏览器",
    icon: KeyRound,
    steps: [
      {
        title: "下单自动生成唯一兑换码",
        titleEn: "Instant code after checkout",
        desc: "付款完成瞬间，订单详情页与邮件同步展示专属 New-API 兑换码。",
        descEn: "Your unique redemption code appears on the order page & email.",
      },
      {
        title: "前往控制台「钱包 → 兑换码」",
        titleEn: "Redeem in Wallet Dashboard",
        desc: "粘贴兑换码点击兑换，美元额度毫秒级到账。",
        descEn: "Paste the code under Wallet → Redeem for instant credit.",
      },
      {
        title: "创建令牌并测通 API 请求",
        titleEn: "Create Token & Test API",
        desc: "在「令牌管理」生成 sk- 密钥，即可用 curl 或任意客户端调用。",
        descEn: "Generate an sk- token and verify with curl or your favorite app.",
      },
    ],
    unixCmd: `# 使用 curl 3 秒测试你的中转 API Key 是否连通 (GPT-6.2 Sol)
curl https://api.your-relay.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-xxxxxxxxxxxxxxxxxxxx" \\
  -d '{
    "model": "gpt-6.2-sol",
    "messages": [{"role": "user", "content": "Hello GPT-6.2!"}]
  }'`,
    windowsCmd: `# PowerShell 3 秒测试你的中转 API Key 是否连通 (GPT-6.2 Sol)
Invoke-RestMethod -Uri "https://api.your-relay.com/v1/chat/completions" \`
  -Method Post \`
  -Headers @{ Authorization = "Bearer sk-xxxxxxxxxxxxxxxxxxxx" } \`
  -ContentType "application/json" \`
  -Body '{"model":"gpt-6.2-sol","messages":[{"role":"user","content":"Hello GPT-6.2!"}]}'`,
    tip: "支持单笔批量购买多个兑换码，团队可按成员独立分配额度。",
    tipEn: "Buy multiple codes in one checkout to distribute separate budgets to your team.",
  },
];

function inferCategory(item: FaqPreviewItem): Exclude<FaqCategoryKey, "all"> {
  const text = `${item.title} ${item.content} ${item.titleEn}`.toLowerCase();
  if (
    text.includes("远程") ||
    text.includes("环境") ||
    text.includes("cli") ||
    text.includes("403") ||
    text.includes("连不上") ||
    text.includes("remote") ||
    text.includes("new-api") ||
    text.includes("客户端")
  ) {
    return "remote";
  }
  if (
    text.includes("推广") ||
    text.includes("返佣") ||
    text.includes("提现") ||
    text.includes("佣金") ||
    text.includes("affiliate") ||
    text.includes("commission")
  ) {
    return "affiliate";
  }
  if (
    text.includes("共享") ||
    text.includes("密码") ||
    text.includes("代充") ||
    text.includes("拼车") ||
    text.includes("shared") ||
    text.includes("seat")
  ) {
    return "account";
  }
  return "order";
}

function getCategoryLabel(cat: FaqCategoryKey, isEn: boolean): string {
  switch (cat) {
    case "all":
      return isEn ? "All Topics" : "全部问题";
    case "order":
      return isEn ? "Orders & Delivery" : "下单与发货";
    case "remote":
      return isEn ? "Setup & Remote Help" : "环境配置与远程";
    case "account":
      return isEn ? "Accounts & Top-Up" : "共享与代充";
    case "affiliate":
      return isEn ? "Affiliate & Payouts" : "推广返佣";
  }
}

function getQuickAction(item: FaqPreviewItem, isEn: boolean): { label: string; href: string } | null {
  const text = `${item.title} ${item.content}`.toLowerCase();
  if (text.includes("远程") || text.includes("cli") || text.includes("环境")) {
    return {
      label: isEn ? "Book free 1-on-1 remote setup" : "去扫码预约免费远程安装",
      href: "/remote-setup",
    };
  }
  if (text.includes("查询") || text.includes("订单号") || text.includes("卡密")) {
    return {
      label: isEn ? "Open Order Lookup" : "前往订单查询中心",
      href: "/query",
    };
  }
  if (text.includes("推广") || text.includes("返佣") || text.includes("提现")) {
    return {
      label: isEn ? "Join Affiliate Program" : "注册获取推广返佣链接",
      href: "/register",
    };
  }
  if (text.includes("共享") || text.includes("密码")) {
    return {
      label: isEn ? "View My Shared Seats" : "查看我的共享座位",
      href: "/user/seats",
    };
  }
  return null;
}

export function FaqGuidesHub({
  locale,
  faqTitle,
  viewAllLabel,
  faqs,
  tutorials = [],
  standalone = false,
}: {
  locale: string;
  faqTitle: string;
  viewAllLabel?: string;
  faqs: FaqPreviewItem[];
  tutorials?: TutorialPreviewItem[];
  standalone?: boolean;
}) {
  const isEn = locale === "en";
  const [activeGuideId, setActiveGuideId] = React.useState<GuideId>("claude");
  const [osType, setOsType] = React.useState<OsType>("unix");
  const [copiedCmd, setCopiedCmd] = React.useState(false);

  const [activeCategory, setActiveCategory] = React.useState<FaqCategoryKey>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [openFaqId, setOpenFaqId] = React.useState<string | null>(faqs[0]?.id ?? null);
  const [helpfulMap, setHelpfulMap] = React.useState<Record<string, boolean>>({});

  const activeGuide =
    QUICK_GUIDES.find((g) => g.id === activeGuideId) ?? QUICK_GUIDES[0];

  const categorizedFaqs = React.useMemo(
    () => faqs.map((item) => ({ ...item, category: inferCategory(item) })),
    [faqs]
  );

  const categoryCounts = React.useMemo(() => {
    const counts: Record<FaqCategoryKey, number> = {
      all: categorizedFaqs.length,
      order: 0,
      remote: 0,
      account: 0,
      affiliate: 0,
    };
    for (const item of categorizedFaqs) {
      counts[item.category] += 1;
    }
    return counts;
  }, [categorizedFaqs]);

  const filteredFaqs = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categorizedFaqs.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.contentEn.toLowerCase().includes(q)
      );
    });
  }, [categorizedFaqs, activeCategory, searchQuery]);

  async function handleCopyCommand() {
    const cmd = osType === "unix" ? activeGuide.unixCmd : activeGuide.windowsCmd;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14 space-y-8 sm:space-y-10">
      {/* Editorial Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
            <BookOpen className="h-3 w-3 text-[#09090b] dark:text-white" />
            <span className="font-mono tracking-[0.14em] uppercase">
              Docs, Playbooks & FAQ
            </span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#09090b] sm:text-3xl dark:text-white">
            {faqTitle}
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
            {isEn
              ? "Interactive CLI & IDE setup playbooks with copyable commands, plus categorized answers on delivery, remote installation, shared seats, and payouts."
              : "交互式 AI 接入实操命令（支持 macOS / Windows 一键切换复制），以及下单发货、免费远程安装、账号安全与返佣提现全维度解答。"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/remote-setup"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#09090b] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-zinc-800 dark:border-white/15 dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
          >
            <QrCode className="h-3.5 w-3.5" />
            {isEn ? "Free 1-on-1 Remote Setup" : "不想折腾？免费远程帮装"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          {!standalone && viewAllLabel && (
            <Link
              href="/faq"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-white px-4 py-2 text-xs font-semibold text-[#09090b] transition-colors hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
            >
              {viewAllLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* PART 1: Interactive AI Onboarding Workbench */}
      <div className="overflow-hidden rounded-[26px] border border-black/[0.08] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f4f1ea] shadow-[0_24px_60px_-30px_rgba(9,9,11,0.14),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-white/10 dark:from-[#12151e] dark:via-[#0d1017] dark:to-[#090b10] dark:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.7)]">
        {/* Workbench Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-4 sm:px-7 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
              <Terminal className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#09090b] sm:text-sm dark:text-white">
                {isEn ? "Interactive Quick-Start Playbooks" : "主流 AI 环境极速接入工作台"}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isEn
                  ? "Choose your tool to inspect steps & copy exact setup commands"
                  : "选择对应 AI 工具，查看三步配置流程并一键复制命令"}
              </p>
            </div>
          </div>

          {/* OS Switcher */}
          <div className="flex w-full sm:w-auto sm:inline-flex items-center rounded-full border border-black/[0.08] bg-white/80 p-1 text-[11px] font-medium dark:border-white/10 dark:bg-white/[0.05]">
            {(
              [
                { id: "unix", label: "macOS / Linux" },
                { id: "windows", label: "Windows PowerShell" },
              ] as const
            ).map((os) => {
              const active = osType === os.id;
              return (
                <button
                  key={os.id}
                  type="button"
                  onClick={() => {
                    setOsType(os.id);
                    setCopiedCmd(false);
                  }}
                  className={`relative flex-1 sm:flex-none whitespace-nowrap rounded-full px-3 py-1 text-center transition-colors cursor-pointer ${
                    active
                      ? "bg-[#09090b] text-white shadow-xs dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-600 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {os.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Workbench 12-Col Body */}
        <div className="grid lg:grid-cols-12">
          {/* Left 4 Cols: Tool Selector List */}
          <div className="min-w-0 border-b border-black/[0.06] p-4 sm:p-5 lg:col-span-4 lg:border-b-0 lg:border-r dark:border-white/[0.08]">
            <p className="mb-3 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              {isEn ? "SELECT ENVIRONMENT" : "选择接入环境"}
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {QUICK_GUIDES.map((guide) => {
                const Icon = guide.icon;
                const active = guide.id === activeGuideId;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => {
                      setActiveGuideId(guide.id);
                      setCopiedCmd(false);
                    }}
                    className={`group relative flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#09090b] bg-[#09090b] text-white shadow-[0_14px_30px_-14px_rgba(9,9,11,0.5)] dark:border-white dark:bg-white dark:text-[#09090b]"
                        : "border-black/[0.06] bg-white/75 text-[#09090b] hover:border-black/15 hover:bg-white dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-zinc-100 dark:hover:border-white/15 dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? "bg-white/15 text-white dark:bg-black/10 dark:text-[#09090b]"
                          : "bg-[#f4f2ec] text-[#09090b] dark:bg-white/10 dark:text-zinc-100"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold">{guide.name}</span>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            active
                              ? "bg-white/15 text-zinc-100 dark:bg-black/10 dark:text-[#09090b]"
                              : "bg-black/[0.05] text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                          }`}
                        >
                          {isEn ? guide.badgeEn : guide.badge}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 truncate text-[11px] ${
                          active
                            ? "text-zinc-300 dark:text-zinc-600"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {isEn ? guide.taglineEn : guide.tagline}
                      </p>
                      <div
                        className={`mt-2 flex items-center gap-2 font-mono text-[10px] ${
                          active
                            ? "text-zinc-400 dark:text-zinc-500"
                            : "text-zinc-400 dark:text-zinc-500"
                        }`}
                      >
                        <span>{isEn ? guide.durationEn : guide.duration}</span>
                        <span>·</span>
                        <span>{guide.prereq}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 8 Cols: Active Guide Steps + Copyable Code Terminal */}
          <div className="min-w-0 p-4 sm:p-7 lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeGuide.id}-${osType}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="min-w-0 space-y-5"
              >
                {/* 3 Horizontal Step Cards */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {activeGuide.steps.map((step, idx) => (
                    <div
                      key={step.title}
                      className="rounded-2xl border border-black/[0.06] bg-white/90 p-3.5 shadow-[0_6px_18px_-14px_rgba(9,9,11,0.16)] dark:border-white/[0.08] dark:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#09090b] font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#09090b]">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                          STEP 0{idx + 1}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-bold text-[#09090b] dark:text-zinc-100">
                        {isEn ? step.titleEn : step.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {isEn ? step.descEn : step.desc}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Sleek Terminal Code Snippet Block */}
                <div className="overflow-hidden rounded-2xl border border-black/15 bg-[#0c0e14] text-zinc-100 shadow-[0_20px_44px_-24px_rgba(0,0,0,0.55)] dark:border-white/12">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 sm:px-4 py-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white/20" />
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white/20" />
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white/20" />
                      <span className="ml-1 truncate font-mono text-[11px] text-zinc-400">
                        {activeGuide.name} ·{" "}
                        {osType === "unix" ? "zsh / bash" : "Windows PowerShell"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCommand}
                      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-zinc-100 transition-colors hover:bg-white/15 cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span>{isEn ? "Copied" : "已复制命令"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>{isEn ? "Copy" : "一键复制"}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-w-full overflow-x-auto p-3.5 sm:p-4 font-mono text-[11px] sm:text-xs leading-relaxed text-zinc-200">
                    <code>
                      {osType === "unix" ? activeGuide.unixCmd : activeGuide.windowsCmd}
                    </code>
                  </pre>
                </div>

                {/* Concierge Escape Hatch Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white/80 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <div className="flex min-w-0 items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                    <MonitorSmartphone className="h-4 w-4 shrink-0 text-[#09090b] dark:text-white" />
                    <span>{isEn ? activeGuide.tipEn : activeGuide.tip}</span>
                  </div>
                  <Link
                    href="/remote-setup"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#09090b] underline-offset-4 hover:underline dark:text-white"
                  >
                    {isEn ? "Book free remote help" : "扫码免费帮装"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* PART 2: Searchable & Categorized FAQ Matrix (4-Col Filter Sidebar + 8-Col Accordion) */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 4 Cols: Search + Category Filter + Direct Help Card */}
        <div className="min-w-0 space-y-4 lg:col-span-4 lg:sticky lg:top-24">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Search FAQs (keys, remote setup, refund...)"
                  : "搜索问题关键词（如：卡密、远程、提现）"
              }
              className="h-11 w-full rounded-2xl border border-black/[0.09] bg-white pl-10 pr-9 text-xs text-[#09090b] placeholder:text-zinc-400 shadow-[0_4px_16px_-10px_rgba(9,9,11,0.12)] outline-none transition-all focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Panel */}
          <div className="rounded-2xl border border-black/[0.08] bg-white p-3 shadow-[0_12px_32px_-20px_rgba(9,9,11,0.12)] dark:border-white/10 dark:bg-white/[0.03]">
            <p className="mb-2 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              {isEn ? "CATEGORIES" : "问题分类筛选"}
            </p>
            <div className="space-y-1">
              {(["all", "order", "remote", "account", "affiliate"] as const).map((cat) => {
                const active = activeCategory === cat;
                const count = categoryCounts[cat];
                if (cat !== "all" && count === 0) return null;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? "bg-[#09090b] text-white shadow-xs dark:bg-white dark:text-[#09090b]"
                        : "text-zinc-600 hover:bg-[#f6f4ef] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    }`}
                  >
                    <span>{getCategoryLabel(cat, isEn)}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        active
                          ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#09090b]"
                          : "bg-black/[0.05] text-zinc-500 dark:bg-white/10 dark:text-zinc-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Human Concierge Card */}
          <div className="rounded-2xl border border-black/[0.08] bg-gradient-to-br from-white to-[#f5f2eb] p-4 space-y-3 dark:border-white/10 dark:from-white/[0.05] dark:to-white/[0.02]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                <LifeBuoy className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#09090b] dark:text-white">
                  {isEn ? "Still need a hand?" : "没找到对应问题？"}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isEn ? "Live engineer response 09:00–24:00" : "09:00 - 24:00 真人工程师实时答疑"}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/remote-setup"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#09090b] px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
              >
                <QrCode className="h-3.5 w-3.5" />
                {isEn ? "Remote QR" : "扫码远程"}
              </Link>
              <Link
                href="/tickets"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-semibold text-[#09090b] transition-colors hover:bg-zinc-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-100 dark:hover:bg-white/10"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {isEn ? "Open Ticket" : "提交工单"}
              </Link>
            </div>
          </div>
        </div>

        {/* Right 8 Cols: Rich Accordion List */}
        <div className="min-w-0 space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between px-1 text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              {isEn
                ? `Showing ${filteredFaqs.length} of ${faqs.length} answers`
                : `共为您匹配到 ${filteredFaqs.length} 条精选解答`}
            </span>
            {(activeCategory !== "all" || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory("all");
                  setSearchQuery("");
                }}
                className="font-medium text-[#09090b] underline-offset-4 hover:underline cursor-pointer dark:text-white"
              >
                {isEn ? "Reset filters" : "重置筛选"}
              </button>
            )}
          </div>

          {filteredFaqs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-black/15 bg-white/70 p-10 text-center space-y-3 dark:border-white/15 dark:bg-white/[0.02]">
              <p className="text-sm font-semibold text-[#09090b] dark:text-white">
                {isEn ? "No matching FAQ found" : "未找到匹配的常见问题"}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isEn
                  ? "Try another keyword or connect directly with our engineer via QR."
                  : "可以更换关键词搜索，或者直接扫码加好友由技术工程师 1 对 1 解答。"}
              </p>
              <Link
                href="/remote-setup"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#09090b]"
              >
                <QrCode className="h-3.5 w-3.5" />
                {isEn ? "Connect with Engineer" : "扫码咨询工程师"}
              </Link>
            </div>
          ) : (
            filteredFaqs.map((faq, index) => {
              const isOpen = openFaqId === faq.id;
              const quickAction = getQuickAction(faq, isEn);
              const isHelpful = Boolean(helpfulMap[faq.id]);

              return (
                <div
                  key={faq.id}
                  className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
                    isOpen
                      ? "border-black/20 bg-white shadow-[0_18px_40px_-24px_rgba(9,9,11,0.18)] dark:border-white/20 dark:bg-white/[0.05]"
                      : "border-black/[0.07] bg-white/85 hover:border-black/15 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.025] dark:hover:border-white/15"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold transition-colors ${
                          isOpen
                            ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                            : "bg-[#f4f2ec] text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <div className="mb-1 flex items-center gap-2">
                          <span className="inline-flex rounded-md border border-black/[0.06] bg-[#f8f7f3] px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-400">
                            {getCategoryLabel(faq.category, isEn)}
                          </span>
                        </div>
                        <span className="block text-sm font-bold text-[#09090b] dark:text-zinc-100">
                          {isEn ? faq.titleEn : faq.title}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
                        isOpen
                          ? "rotate-45 border-[#09090b] bg-[#09090b] text-white dark:border-white dark:bg-white dark:text-[#09090b]"
                          : "border-black/10 bg-transparent text-zinc-500 dark:border-white/15 dark:text-zinc-400"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-black/[0.06] bg-[#faf9f6]/70 px-5 pb-4 pt-4 space-y-4 dark:border-white/[0.07] dark:bg-white/[0.02]">
                          <p className="pl-10 text-xs leading-relaxed text-zinc-600 sm:text-sm whitespace-pre-wrap dark:text-zinc-300">
                            {isEn ? faq.contentEn : faq.content}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-3 pl-10 pt-1">
                            {quickAction ? (
                              <Link
                                href={quickAction.href}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#09090b] underline-offset-4 hover:underline dark:text-white"
                              >
                                {quickAction.label}
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setHelpfulMap((prev) => ({
                                  ...prev,
                                  [faq.id]: !prev[faq.id],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                isHelpful
                                  ? "border-[#09090b] bg-[#09090b] text-white dark:border-white dark:bg-white dark:text-[#09090b]"
                                  : "border-black/[0.08] bg-white text-zinc-500 hover:border-black/20 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400"
                              }`}
                            >
                              <ThumbsUp className="h-3 w-3" />
                              {isHelpful
                                ? isEn
                                  ? "Marked helpful"
                                  : "已觉得有帮助"
                                : isEn
                                  ? "Helpful"
                                  : "有帮助"}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PART 3: Featured Deep-Dive Tutorial Articles from Database */}
      {tutorials.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#09090b] dark:text-white" />
              <h3 className="text-base font-bold text-[#09090b] dark:text-white">
                {isEn ? "In-Depth Setup Tutorials" : "图文进阶接入文档"}
              </h3>
            </div>
            {!standalone && (
              <Link
                href="/faq"
                className="text-xs font-semibold text-zinc-600 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
              >
                {isEn ? "Browse all guides →" : "全部教程 →"}
              </Link>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {tutorials.map((tut, idx) => (
              <Link
                key={tut.id}
                href={`/tutorials/${tut.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-black/20 hover:shadow-[0_16px_36px_-22px_rgba(9,9,11,0.18)] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-[#f4f2ec] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#09090b] dark:bg-white/10 dark:text-zinc-200">
                      GUIDE 0{idx + 1}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#09090b] dark:group-hover:text-white" />
                  </div>
                  <h4 className="text-sm font-bold text-[#09090b] line-clamp-2 dark:text-zinc-100">
                    {isEn ? tut.titleEn : tut.title}
                  </h4>
                  <p className="text-xs leading-relaxed text-zinc-500 line-clamp-3 dark:text-zinc-400">
                    {isEn ? tut.contentEn : tut.content}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-[#09090b] dark:text-zinc-200">
                  {isEn ? "Read full guide" : "阅读完整教程"}
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
