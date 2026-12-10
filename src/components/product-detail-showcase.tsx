"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Layers,
  MonitorSmartphone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BrandIcon } from "@/components/brand-icon";

interface BrandPlaybook {
  seriesTag: string;
  badges: string[];
  specs: { k: string; v: string; kEn: string; vEn: string }[];
  quickCmdTitle: string;
  quickCmd: string;
  precautions: { title: string; desc: string; titleEn: string; descEn: string }[];
}

const BRAND_PLAYBOOKS: Record<string, BrandPlaybook> = {
  openai: {
    seriesTag: "OPENAI · GPT-6.2 ASTRA & SOL",
    badges: ["GPT-6.2 Astra", "GPT-6.2 Sol", "1.05M 上下文", "Codex CLI v0.166+"],
    specs: [
      { k: "旗舰主力模型", v: "GPT-6.2 Astra（复杂推理 / 软件工程）", kEn: "Flagship Model", vEn: "GPT-6.2 Astra (Reasoning & SWE)" },
      { k: "日常极速模型", v: "GPT-6.2 Sol（低延迟高性价比）", kEn: "Fast Companion", vEn: "GPT-6.2 Sol (Low Latency)" },
      { k: "上下文与开发工具", v: "1.05M Token · ChatGPT Work & Codex CLI", kEn: "Context & IDE", vEn: "1.05M Tokens · Work & Codex CLI" },
      { k: "CLI 最低版本要求", v: "@openai/codex ≥ v0.166.0", kEn: "CLI Requirement", vEn: "@openai/codex ≥ v0.166.0" },
    ],
    quickCmdTitle: "Codex CLI 快速启用 GPT-6.2 Astra",
    quickCmd: `# 升级至 v0.166+ 以解锁 GPT-6.2 Astra / Sol
npm install -g @openai/codex@latest

# 登录 Plus/Team 账号或直接指定旗舰模型启动
codex --model gpt-6.2-astra`,
    precautions: [
      {
        title: "推荐使用洁净海外住宅 IP",
        desc: "避免频繁跨国切换低质机场节点，可搭配本店「美国静态住宅 IP」稳保账号不降智。",
        titleEn: "Use a clean overseas residential IP",
        descEn: "Avoid frequent cross-region node hopping; pair with our US Residential IP for stability.",
      },
      {
        title: "支持免登录查单与邮件双备份",
        desc: "卡密发货后同时写入订单详情与接收邮箱，随时可凭订单号与查询密码找回。",
        titleEn: "Dual backup via order lookup & email",
        descEn: "Your code is saved in both Order Lookup and your inbox for permanent retrieval.",
      },
      {
        title: "免费 1 对 1 远程装机保障",
        desc: "若遇到 Codex CLI 版本报错、代理不通或环境缺失，下单后扫码免费帮您全程装通。",
        titleEn: "Free 1-on-1 remote setup guarantee",
        descEn: "Hit any CLI or proxy error? Scan our QR after checkout for a free 10-minute remote fix.",
      },
    ],
  },
  claude: {
    seriesTag: "ANTHROPIC · CLAUDE 5.5 SERIES",
    badges: ["Claude Opus 5.5", "Claude Sonnet 5.5", "Claude Code CLI", "MCP 原生支持"],
    specs: [
      { k: "旗舰编程模型", v: "Claude Opus 5.5 & Sonnet 5.5", kEn: "Flagship Coding", vEn: "Claude Opus 5.5 & Sonnet 5.5" },
      { k: "终端编程代理", v: "Claude Code CLI 原生深度集成", kEn: "Terminal Agent", vEn: "Native Claude Code CLI" },
      { k: "开通方式", v: "官方正版渠道代充 · 回传账单回执", kEn: "Activation", vEn: "Official channel + billing receipt" },
      { k: "生态兼容", v: "Web / Desktop / MCP Servers / IDE", kEn: "Ecosystem", vEn: "Web, Desktop, MCP & IDE" },
    ],
    quickCmdTitle: "Claude Code CLI 一键安装与启动",
    quickCmd: `# 全局安装官方 Claude Code CLI
npm install -g @anthropic-ai/claude-code

# 进入项目目录登录并启动 Opus / Sonnet 5.5
cd your-project && claude`,
    precautions: [
      {
        title: "强烈建议固定洁净美/欧住宅 IP",
        desc: "Anthropic 风控对共享机场 IP 较敏感，固定使用纯净住宅 IP 可极大提升账号寿命。",
        titleEn: "Pin a clean US/EU residential IP",
        descEn: "Anthropic actively screens shared datacenter IPs; a static residential IP keeps accounts safe.",
      },
      {
        title: "开通完成后建议修改密码",
        desc: "代充仅用于官方通道支付，收到开通邮件回执后请立即修改密码或开启两步验证。",
        titleEn: "Rotate password right after top-up",
        descEn: "Once you receive the official activation receipt, update your password and enable 2FA.",
      },
      {
        title: "免费 1 对 1 远程调通 CLI & MCP",
        desc: "包括 Node 环境、网络代理、终端登录及常用 MCP 工具链，下单均可免费预约远程配置。",
        titleEn: "Free remote CLI & MCP setup",
        descEn: "We configure Node, proxies, CLI auth, and MCP servers live on your machine for free.",
      },
    ],
  },
  grok: {
    seriesTag: "XAI · SUPERGROK & GROK 4.7",
    badges: ["Grok 4.7", "DeepSearch", "实时 X 情报", "高速代码代理"],
    specs: [
      { k: "最新旗舰模型", v: "Grok 4.7 & Grok 4 Fast", kEn: "Latest Model", vEn: "Grok 4.7 & Grok 4 Fast" },
      { k: "独家实时能力", v: "DeepSearch 全网 + 实时 X 数据流", kEn: "Real-Time Data", vEn: "DeepSearch + Live X Stream" },
      { k: "适用端", v: "grok.com 网页版 / X App / iOS & Android", kEn: "Platforms", vEn: "grok.com, X App, iOS & Android" },
      { k: "交付保障", v: "官方正规开通 · 邮件回执可查", kEn: "Delivery", vEn: "Official activation + email receipt" },
    ],
    quickCmdTitle: "验证 Grok 4.7 接入状态",
    quickCmd: `# 登录 grok.com 切换至 Grok 4.7 / DeepSearch
# 若使用 API 官 Key 调用 xAI 兼容端点：
curl https://api.x.ai/v1/models -H "Authorization: Bearer xai-xxxx"`,
    precautions: [
      {
        title: "核对绑定邮箱与 X 账号一致",
        desc: "请填写您登录 grok.com 或 X 使用的准确邮箱，以便一次性快速激活。",
        titleEn: "Double-check your xAI / X email",
        descEn: "Provide the exact email tied to your grok.com or X account for instant activation.",
      },
      {
        title: "支持免费远程网络环境优化",
        desc: "若遇到地区限制提示无法访问 grok.com，可扫码由工程师远程协助调优。",
        titleEn: "Free remote network tuning",
        descEn: "Seeing regional blocks on grok.com? Book our free remote setup anytime.",
      },
    ],
  },
  gemini: {
    seriesTag: "GOOGLE · GEMINI 4 & 3.1 PRO",
    badges: ["Gemini 4", "Gemini 3.1 Pro", "Veo 视频", "2TB Google One"],
    specs: [
      { k: "旗舰多模态模型", v: "Gemini 4 & Gemini 3.1 Pro", kEn: "Flagship Models", vEn: "Gemini 4 & Gemini 3.1 Pro" },
      { k: "视频与云端权益", v: "Veo 高清视频生成 + 2TB Google One", kEn: "Perks", vEn: "Veo Video + 2TB Google One" },
      { k: "开发生态", v: "Gemini CLI / AI Studio / Workspace", kEn: "Dev Ecosystem", vEn: "Gemini CLI, AI Studio & Workspace" },
      { k: "账号属性", v: "独享成品会员号 · 支持改密换绑", kEn: "Account Type", vEn: "Private account · Full control" },
    ],
    quickCmdTitle: "本地终端快速安装 Gemini CLI",
    quickCmd: `# 安装并启动官方 Gemini CLI
npm install -g @google/gemini-cli
gemini`,
    precautions: [
      {
        title: "首次登录请绑定个人安全选项",
        desc: "拿到独享成品号后建议在洁净美区节点登录，并第一时间修改密码与辅助邮箱。",
        titleEn: "Secure your private account immediately",
        descEn: "Sign in on a clean US node and update your password & recovery email right away.",
      },
      {
        title: "支持免费远程配置 CLI 与浏览器环境",
        desc: "购买后如遇 Google 地区不支持提示，可随时扫码由工程师免费远程调通。",
        titleEn: "Free remote CLI & browser setup",
        descEn: "Hit a region warning? Connect via our QR for free 1-on-1 setup.",
      },
    ],
  },
  muse: {
    seriesTag: "MUSE STUDIO · PRO CREATIVE",
    badges: ["无限创意画板", "4K 无水印导出", "优先算力通道", "卡密秒发"],
    specs: [
      { k: "会员等级", v: "Muse Pro 全功能高阶版", kEn: "Tier", vEn: "Muse Pro Full Access" },
      { k: "导出与算力", v: "无限画板 · 高清无水印 · 极速队列", kEn: "Compute", vEn: "Unlimited canvas & priority queue" },
      { k: "发货模式", v: "付款 0.8s 自动发放激活卡密", kEn: "Delivery", vEn: "0.8s automated code delivery" },
      { k: "售后服务", v: "无效包换 · 7×24 工单响应", kEn: "Warranty", vEn: "Replacement guarantee & 24/7 support" },
    ],
    quickCmdTitle: "卡密激活快速核对流程",
    quickCmd: `1. 复制订单页发放的 MUSE-PRO-xxxx 激活码
2. 登录 Muse 官网 -> Account -> Redeem Code
3. 粘贴激活，刷新页面即可看到 PRO 徽章生效`,
    precautions: [
      {
        title: "请在 24 小时内完成兑换",
        desc: "卡密一经售出即与您的订单绑定，建议收到后及时前往官网兑换使用。",
        titleEn: "Redeem within 24 hours",
        descEn: "Keys are exclusively locked to your order—please redeem promptly upon receipt.",
      },
      {
        title: "免费远程协助激活与网络调试",
        desc: "如在官网兑换页加载缓慢或遇到支付区验证，可扫码免费预约远程协助。",
        titleEn: "Free remote activation help",
        descEn: "Need help accessing the redeem portal? Scan our QR for live assistance.",
      },
    ],
  },
  proxy: {
    seriesTag: "ISP · STATIC RESIDENTIAL IP",
    badges: ["双原生家宽", "低欺诈评分", "SOCKS5 / HTTP", "独享不共享"],
    specs: [
      { k: "IP 属性", v: "美国双原生静态住宅家宽（独享）", kEn: "IP Type", vEn: "Dedicated US Static Residential ISP" },
      { k: "适用场景", v: "Claude / GPT-6.2 / Gemini / TikTok 养号", kEn: "Best For", vEn: "Claude, GPT-6.2, Gemini & TikTok" },
      { k: "协议支持", v: "SOCKS5 / HTTP(S) 全客户端兼容", kEn: "Protocols", vEn: "SOCKS5 & HTTP(S)" },
      { k: "发货形式", v: "秒发 IP:端口:账号:密码 · 免费帮配置", kEn: "Delivery", vEn: "Instant credentials + free config" },
    ],
    quickCmdTitle: "3 秒验证住宅 IP 出口与纯净度",
    quickCmd: `# 使用发货的 SOCKS5 凭证测试出口归属地
curl --socks5 user:pass@ip:port https://ipinfo.io/json`,
    precautions: [
      {
        title: "不会配置代理客户端？免费远程帮装",
        desc: "支持 Clash / Shadowrocket / SwitchyOmega / 指纹浏览器，下单后扫码免费配好。",
        titleEn: "Free client configuration included",
        descEn: "We configure Clash, SwitchyOmega, or terminal proxy rules live for free.",
      },
      {
        title: "严禁用于违规扫描或滥用行为",
        desc: "纯净家宽 IP 专为 AI 研发与正规出海办公提供，违规使用将自动触发回收。",
        titleEn: "Legitimate AI & dev use only",
        descEn: "Clean residential nodes are strictly for AI workflows and legitimate business use.",
      },
    ],
  },
  sms: {
    seriesTag: "GLOBAL · REAL-SIM VERIFICATION",
    badges: ["海外实体 SIM 卡", "OpenAI / Claude 可用", "秒发提取码", "高通过率"],
    specs: [
      { k: "号码来源", v: "美 / 英 / 加 / 日真机实体 SIM 卡", kEn: "Number Source", vEn: "Real US/UK/CA/JP SIM Cards" },
      { k: "支持平台", v: "OpenAI / Claude / Google / X / Telegram", kEn: "Supported Apps", vEn: "OpenAI, Claude, Google, X, TG" },
      { k: "套餐可选", v: "单次极速接码 / 30 天独享月租号", kEn: "Plans", vEn: "Single verify or 30-day private SIM" },
      { k: "未收到保障", v: "单次码超时未收到短信不扣次可重试", kEn: "Guarantee", vEn: "No charge if SMS times out" },
    ],
    quickCmdTitle: "高通过率接码防风控小贴士",
    quickCmd: `1. 浏览器开启无痕窗口 + 切换至与号码同国家节点
2. 在接码平台输入订单提取码获取手机号
3. 目标站点点击发送验证码 -> 10~30 秒实时显示短信`,
    precautions: [
      {
        title: "号码归属地需尽量与节点一致",
        desc: "例如使用美国实体卡验证 OpenAI / Claude 时，建议使用美国住宅 IP，通过率最高。",
        titleEn: "Match IP country with SIM country",
        descEn: "Pair a US SIM with a US IP for the highest verification pass rate.",
      },
      {
        title: "长期主力账号推荐「独享月租号」",
        desc: "月租号归您一人独享，支持后续二次风控重验与多平台安全绑定。",
        titleEn: "Choose 30-day rental for primary accounts",
        descEn: "Dedicated SIM rentals let you receive future 2FA prompts anytime.",
      },
    ],
  },
  api: {
    seriesTag: "API · GPT-6.2 ASTRA & CLAUDE 5.5",
    badges: ["gpt-6.2-astra", "claude-opus-5-5", "Tier 3+ 高并发", "永不过期"],
    specs: [
      { k: "支持旗舰模型", v: "GPT-6.2 Astra / Sol · Claude 5.5 · Gemini 4 · Grok 4.7", kEn: "Flagship Models", vEn: "GPT-6.2 Astra/Sol, Claude 5.5, Gemini 4, Grok 4.7" },
      { k: "接口兼容性", v: "100% 兼容 OpenAI & Anthropic 原生 SDK", kEn: "Compatibility", vEn: "100% OpenAI & Anthropic SDK native" },
      { k: "支持工具", v: "Claude Code / Codex CLI / Cursor / Cline / Dify", kEn: "Clients", vEn: "Claude Code, Codex CLI, Cursor, Cline" },
      { k: "计费与有效期", v: "按量透明计费 · 余额永久有效不过期", kEn: "Billing", vEn: "Pay-as-you-go · Credits never expire" },
    ],
    quickCmdTitle: "3 秒 curl 实测 GPT-6.2 Astra 连通性",
    quickCmd: `curl https://api.openai.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-your-key" \\
  -d '{"model":"gpt-6.2-astra","messages":[{"role":"user","content":"Hello!"}]}'`,
    precautions: [
      {
        title: "请妥善保管 sk- 密钥勿上传公网仓库",
        desc: "建议写入本地 `.env` 或系统环境变量，切勿硬编码提交到 GitHub 公开仓库。",
        titleEn: "Keep your sk- key out of public repos",
        descEn: "Store keys in local `.env` or shell profiles—never commit them to public Git repos.",
      },
      {
        title: "全链路免费 1 对 1 远程接入调试",
        desc: "不管是 Claude Code、Codex CLI 还是 Cursor / Cline 接入配置，均可扫码免费远程搞定。",
        titleEn: "Free remote IDE & CLI integration",
        descEn: "We'll wire your key into Claude Code, Codex CLI, or Cursor live on screen for free.",
      },
    ],
  },
};

type GuideTabKey = "steps" | "specs" | "safety";
type DetailSectionFilter = "all" | 0 | 1 | 2;

type DetailBlock =
  | { type: "quote"; text: string }
  | { type: "subheading"; text: string }
  | { type: "callout"; tone: "warn" | "ok" | "bad" | "info" | "neutral"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; text: string };

interface ParsedDetailSection {
  title: string;
  blocks: DetailBlock[];
}

function normalizeSpecKey(raw: string): string {
  return raw
    .replace(/[\s·｜|（）()【】\[\]`*_¥￥]/g, "")
    .toLowerCase();
}

function detectCalloutTone(text: string): "warn" | "ok" | "bad" | "info" | "neutral" {
  const trimmed = text.trim();
  if (trimmed.startsWith("⚠️") || trimmed.startsWith("⚠")) return "warn";
  if (trimmed.startsWith("✅") || trimmed.startsWith("✓")) return "ok";
  if (trimmed.startsWith("❌") || trimmed.startsWith("🚫") || trimmed.startsWith("✘")) return "bad";
  if (
    trimmed.startsWith("⏳") ||
    trimmed.startsWith("🧊") ||
    trimmed.startsWith("📦") ||
    trimmed.startsWith("⏱") ||
    trimmed.startsWith("📌") ||
    trimmed.startsWith("🔒")
  ) {
    return "info";
  }
  return "neutral";
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/.test(trimmed);
}

function parseDetailBlocks(lines: string[]): DetailBlock[] {
  const blocks: DetailBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s*/, ""));
        i++;
      }
      blocks.push({ type: "quote", text: quoteLines.join(" ") });
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "subheading", text: line.replace(/^###\s+/, "").trim() });
      i++;
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        const cells = splitTableRow(rowLine);
        while (cells.length < headers.length) cells.push("");
        rows.push(cells.slice(0, headers.length));
        i++;
      }
      if (headers.length > 0 && rows.length > 0) {
        blocks.push({ type: "table", headers, rows });
      }
      continue;
    }

    // Bullet / callout line
    if (/^[-•]\s+/.test(line)) {
      const content = line.replace(/^[-•]\s+/, "").trim();
      blocks.push({
        type: "callout",
        tone: detectCalloutTone(content),
        text: content,
      });
      i++;
      continue;
    }

    // Numbered steps
    if (/^\d+[\.\、\)]\s+/.test(line)) {
      const stepItems: string[] = [];
      while (i < lines.length && /^\d+[\.\、\)]\s+/.test(lines[i].trim())) {
        stepItems.push(lines[i].trim().replace(/^\d+[\.\、\)]\s+/, ""));
        i++;
      }
      blocks.push({ type: "steps", items: stepItems });
      continue;
    }

    blocks.push({ type: "paragraph", text: line });
    i++;
  }

  return blocks;
}

function parseStructuredPurchaseDetails(
  raw: string | null | undefined
): ParsedDetailSection[] {
  if (!raw || !/^##\s+/m.test(raw)) return [];
  const sections: ParsedDetailSection[] = [];
  const rawLines = raw.split(/\r?\n/);

  let currentTitle: string | null = null;
  let currentLines: string[] = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("## ")) {
      if (currentTitle !== null) {
        sections.push({
          title: currentTitle,
          blocks: parseDetailBlocks(currentLines),
        });
      }
      currentTitle = trimmed.replace(/^##\s+/, "").trim();
      currentLines = [];
    } else if (currentTitle !== null) {
      currentLines.push(line);
    }
  }

  if (currentTitle !== null) {
    sections.push({
      title: currentTitle,
      blocks: parseDetailBlocks(currentLines),
    });
  }

  return sections;
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          className="mx-0.5 rounded-md border border-black/[0.08] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#09090b] dark:border-white/15 dark:bg-white/10 dark:text-zinc-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-bold text-[#09090b] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTutorialSteps(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^\d+[\.\、\)]\s*/, ""));
}

export function ProductDetailShowcase({
  locale,
  product,
  categoryName,
  deliveryLabel,
  skus = [],
  selectedSkuId,
  onSelectSku,
}: {
  locale: string;
  product: {
    name: string;
    nameEn: string;
    brand: string;
    description: string;
    descriptionEn: string;
    tutorial: string | null;
    deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
  };
  categoryName: string;
  deliveryLabel: string;
  skus?: Array<{
    id: string;
    name: string;
    nameEn: string;
    price: string;
    stockCount?: number | null;
  }>;
  selectedSkuId?: string;
  onSelectSku?: (skuId: string) => void;
}) {
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = React.useState<GuideTabKey>("steps");
  const [sectionFilter, setSectionFilter] = React.useState<DetailSectionFilter>("all");
  const [checkedSteps, setCheckedSteps] = React.useState<Record<string, boolean>>({});
  const [copiedCmd, setCopiedCmd] = React.useState(false);

  // Subtle 3D interactive tilt & specular light on the hero product card
  const cardRef = React.useRef<HTMLDivElement>(null);
  const mx = useMotionValue(180);
  const my = useMotionValue(120);
  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const rx = useSpring(rxRaw, { stiffness: 200, damping: 24 });
  const ry = useSpring(ryRaw, { stiffness: 200, damping: 24 });
  const sheenBg = useMotionTemplate`radial-gradient(340px circle at ${mx}px ${my}px, rgba(9,9,11,0.055), transparent 70%)`;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mx.set(x);
    my.set(y);
    ryRaw.set(((x / rect.width) - 0.5) * 4.5);
    rxRaw.set(-((y / rect.height) - 0.5) * 4.5);
  }

  function handlePointerLeave() {
    rxRaw.set(0);
    ryRaw.set(0);
  }

  const brandKey = product.brand.toLowerCase();
  const playbook =
    BRAND_PLAYBOOKS[brandKey] ??
    (brandKey === "codex" || brandKey === "chatgpt"
      ? BRAND_PLAYBOOKS.openai
      : BRAND_PLAYBOOKS.openai);

  const cleanDesc = (isEn ? product.descriptionEn : product.description).replaceAll("**", "");
  const structuredSections = React.useMemo(
    () => parseStructuredPurchaseDetails(product.tutorial),
    [product.tutorial]
  );
  const tutorialSteps = parseTutorialSteps(product.tutorial);
  const completedCount = tutorialSteps.filter((_, i) => checkedSteps[`legacy-${i}`]).length;
  const activeSku = skus.find((s) => s.id === selectedSkuId) ?? skus[0];

  function matchRowToSku(firstCell: string) {
    const cleanCell = normalizeSpecKey(firstCell.replace(/\*\*/g, "").replace(/`/g, ""));
    if (!cleanCell || skus.length === 0) return undefined;
    const exact = skus.find((s) => normalizeSpecKey(s.name) === cleanCell);
    if (exact) return exact;
    return skus.find((s) => {
      const normSku = normalizeSpecKey(s.name);
      return (
        normSku.length >= 4 &&
        cleanCell.length >= 4 &&
        (normSku.includes(cleanCell) || cleanCell.includes(normSku))
      );
    });
  }

  async function handleCopyCmd() {
    try {
      await navigator.clipboard.writeText(playbook.quickCmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* 1. Sculpted 3D-Tilt Porcelain Product Hero Card */}
      <div className="[perspective:1100px]">
        <motion.div
          ref={cardRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={
            prefersReducedMotion
              ? undefined
              : { rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }
          }
          className="relative overflow-hidden rounded-[28px] border border-black/[0.08] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f3efe8] p-4 sm:p-6 shadow-[0_24px_60px_-30px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] dark:border-white/10 dark:from-[#12151e] dark:via-[#0e1017] dark:to-[#0a0c12] dark:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.75)]"
        >
          {/* Mouse-tracking pearl sheen & architectural dot overlay */}
          <motion.div
            className="pointer-events-none absolute inset-0"
            style={{ background: sheenBg }}
          />
          <div className="bg-tech-dots pointer-events-none absolute inset-0 opacity-35 dark:opacity-20" />

          <div className="relative space-y-5">
            {/* Top Brand & Title Row */}
            <div className="flex items-start gap-3.5 sm:gap-4">
              <motion.div
                whileHover={prefersReducedMotion ? undefined : { scale: 1.06, rotate: -2 }}
                transition={{ type: "spring", stiffness: 360, damping: 20 }}
                className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] text-white shadow-[0_16px_30px_-12px_rgba(9,9,11,0.55)] dark:bg-white dark:text-[#09090b]"
              >
                <BrandIcon brand={product.brand} className="h-6 w-6 sm:h-7 sm:w-7" />
              </motion.div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                    {playbook.seriesTag}
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[#09090b] dark:border-white/12 dark:bg-white/10 dark:text-zinc-200">
                    {categoryName}
                  </span>
                </div>
                <h1 className="text-lg font-extrabold leading-snug tracking-tight text-[#09090b] sm:text-2xl dark:text-white">
                  {isEn ? product.nameEn : product.name}
                </h1>
              </div>
            </div>

            {/* 2026 Frontier Model & Spec Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#09090b] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-[#09090b]">
                <Zap className="h-3 w-3" />
                {deliveryLabel}
              </span>
              {playbook.badges.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/90 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#09090b] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                >
                  {b}
                </span>
              ))}
            </div>

            {/* Clean Description */}
            <p className="text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-300">
              {cleanDesc}
            </p>

            {/* 2x2 Minimalist Assurance Grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                { icon: ShieldCheck, text: isEn ? "Encrypted Checkout" : "加密通道安全支付" },
                { icon: CheckCircle2, text: isEn ? "0.8s Auto Fulfillment" : "订单事务级自动履约" },
                { icon: Sparkles, text: isEn ? "Guest Lookup Ready" : "支持免登录随时查单" },
                { icon: Layers, text: isEn ? "24/7 Ticket Support" : "7×24 工单售后兜底" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.text}
                    className="flex min-w-0 items-center gap-1.5 sm:gap-2 rounded-xl border border-black/[0.06] bg-white/80 px-2.5 py-2 sm:px-3 sm:py-2.5 font-medium text-zinc-700 dark:border-white/[0.07] dark:bg-white/[0.04] dark:text-zinc-300"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#09090b] dark:text-white" />
                    <span className="truncate">{item.text}</span>
                  </div>
                );
              })}
            </div>

            {/* Signature Free 1-on-1 Remote Setup Concierge Banner */}
            <Link
              href="/remote-setup"
              className="group relative flex items-center justify-between gap-2.5 sm:gap-3 overflow-hidden rounded-2xl border border-black/15 bg-[#09090b] px-3.5 py-3 sm:px-4 sm:py-3.5 text-white shadow-[0_18px_36px_-18px_rgba(9,9,11,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#14151a] dark:border-white/15"
            >
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white">
                  <MonitorSmartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">
                    {isEn
                      ? "Free 1-on-1 Remote Setup Included"
                      : "购此商品免费送 1v1 远程搭建环境"}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {isEn
                      ? "Scan QR after checkout · Ready to use in 10 min"
                      : "下单扫码加好友 · 工程师远程装好实测可用"}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white px-2.5 sm:px-3 py-1 text-[11px] font-bold text-[#09090b] transition-transform duration-200 group-hover:scale-105">
                <QrCode className="h-3 w-3" />
                {isEn ? "QR" : "去扫码"}
              </span>
            </Link>
          </div>
        </motion.div>
      </div>

      {/* 2. Image-3-Style 3-Part Purchase Details Workbench (or legacy 3-tab fallback) */}
      {structuredSections.length > 0 ? (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-[26px] border border-black/[0.08] bg-white shadow-[0_20px_50px_-30px_rgba(9,9,11,0.14)] dark:border-white/10 dark:bg-[#10121a]"
        >
          {/* Overview Directory + Section Pills */}
          <div className="border-b border-black/[0.06] bg-[#faf9f6] p-4 sm:p-5 space-y-3.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                  <BookOpen className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-extrabold tracking-tight text-[#09090b] dark:text-white">
                  {isEn ? "Purchase Guide & SKU Matrix" : "购买详情 · 按顺序看完这三块就够了"}
                </span>
              </div>
              {activeSku && (
                <span className="max-w-full truncate rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-300">
                  已选：{activeSku.name}
                </span>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all" as const, label: isEn ? "All Details" : "全部详情" },
                ...structuredSections.slice(0, 3).map((sec, idx) => ({
                  id: idx as 0 | 1 | 2,
                  label: sec.title.replace(/[？?]$/, ""),
                })),
              ].map((pill) => {
                const isActive = sectionFilter === pill.id;
                return (
                  <button
                    key={String(pill.id)}
                    type="button"
                    onClick={() => setSectionFilter(pill.id)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#09090b] text-white shadow-xs dark:bg-white dark:text-[#09090b]"
                        : "border border-black/[0.08] bg-white text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* 3-Part Summary Strip (modeled on Image 3 header box) */}
            <div className="grid gap-1.5 rounded-2xl border border-black/[0.06] bg-white p-3 text-[11px] dark:border-white/[0.08] dark:bg-white/[0.03]">
              {structuredSections.slice(0, 3).map((sec, idx) => {
                const quoteBlock = sec.blocks.find((b) => b.type === "quote");
                const tagColor =
                  idx === 0
                    ? "bg-sky-500/12 text-sky-700 dark:text-sky-300"
                    : idx === 1
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/12 text-rose-700 dark:text-rose-300";
                return (
                  <button
                    key={sec.title}
                    type="button"
                    onClick={() => setSectionFilter(idx as 0 | 1 | 2)}
                    className="flex flex-wrap items-baseline gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-[#faf9f6] cursor-pointer dark:hover:bg-white/[0.04]"
                  >
                    <span className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${tagColor}`}>
                      {sec.title}
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-300">
                      {quoteBlock && quoteBlock.type === "quote"
                        ? quoteBlock.text
                        : idx === 0
                          ? "买到什么、特殊要求、各规格区别对照"
                          : idx === 1
                            ? "发货格式、激活使用步骤与常见验证处理"
                            : "保什么、不保什么、本站工单售后标准"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Structured Sections Body */}
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {structuredSections.map((sec, secIdx) => {
              if (sectionFilter !== "all" && sectionFilter !== secIdx) return null;

              const headerBadgeCls =
                secIdx === 0
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : secIdx === 1
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-[#09090b]";

              return (
                <div key={sec.title} className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-lg px-2 font-mono text-[11px] font-bold ${headerBadgeCls}`}
                      >
                        0{secIdx + 1}
                      </span>
                      <h3 className="text-sm font-extrabold tracking-tight text-[#09090b] sm:text-base dark:text-white">
                        {sec.title}
                      </h3>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {sec.blocks.map((block, bIdx) => {
                      if (block.type === "quote") {
                        return (
                          <p
                            key={bIdx}
                            className="rounded-xl border-l-2 border-[#09090b]/40 bg-[#faf9f6] px-3.5 py-2 text-xs font-medium text-zinc-600 dark:border-white/30 dark:bg-white/[0.03] dark:text-zinc-300"
                          >
                            {renderInlineMarkdown(block.text)}
                          </p>
                        );
                      }

                      if (block.type === "subheading") {
                        return (
                          <h4
                            key={bIdx}
                            className="pt-1 text-xs font-extrabold text-[#09090b] dark:text-white"
                          >
                            {block.text}
                          </h4>
                        );
                      }

                      if (block.type === "callout") {
                        const toneCls =
                          block.tone === "warn"
                            ? "border-amber-500/30 bg-amber-500/[0.07] text-amber-950 dark:text-amber-100"
                            : block.tone === "ok"
                              ? "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-950 dark:text-emerald-100"
                              : block.tone === "bad"
                                ? "border-rose-500/30 bg-rose-500/[0.07] text-rose-950 dark:text-rose-100"
                                : block.tone === "info"
                                  ? "border-sky-500/25 bg-sky-500/[0.06] text-zinc-800 dark:text-zinc-100"
                                  : "border-black/[0.07] bg-[#faf9f6] text-zinc-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-200";

                        return (
                          <div
                            key={bIdx}
                            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${toneCls}`}
                          >
                            {renderInlineMarkdown(block.text)}
                          </div>
                        );
                      }

                      if (block.type === "steps") {
                        return (
                          <div key={bIdx} className="space-y-2">
                            {block.items.map((stepText, sIdx) => {
                              const stepKey = `${secIdx}-${bIdx}-${sIdx}`;
                              const done = Boolean(checkedSteps[stepKey]);
                              return (
                                <button
                                  key={stepKey}
                                  type="button"
                                  onClick={() =>
                                    setCheckedSteps((prev) => ({
                                      ...prev,
                                      [stepKey]: !prev[stepKey],
                                    }))
                                  }
                                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                    done
                                      ? "border-[#09090b]/25 bg-[#f4f2ec] dark:border-white/25 dark:bg-white/[0.06]"
                                      : "border-black/[0.06] bg-[#faf9f6] hover:border-black/15 hover:bg-white dark:border-white/[0.07] dark:bg-white/[0.025]"
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-colors ${
                                      done
                                        ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                                        : "border border-black/15 bg-white text-[#09090b] dark:border-white/20 dark:bg-white/10 dark:text-zinc-200"
                                    }`}
                                  >
                                    {done ? <Check className="h-3 w-3" /> : `0${sIdx + 1}`}
                                  </span>
                                  <span
                                    className={`text-xs leading-relaxed ${
                                      done
                                        ? "text-zinc-500 line-through dark:text-zinc-400"
                                        : "text-zinc-700 dark:text-zinc-200"
                                    }`}
                                  >
                                    {renderInlineMarkdown(stepText)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      }

                      if (block.type === "table") {
                        const isSkuSpecTable =
                          /规格|套餐|SKU/i.test(block.headers[0] ?? "") && skus.length > 0;

                        return (
                          <div
                            key={bIdx}
                            className="overflow-x-auto rounded-2xl border border-black/[0.08] bg-white dark:border-white/10 dark:bg-[#0d0f16]"
                          >
                            <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-black/[0.07] bg-[#f4f2ec] text-[11px] font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100">
                                  {block.headers.map((h, hIdx) => (
                                    <th key={hIdx} className="px-3 py-2.5 whitespace-nowrap">
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                                {block.rows.map((row, rIdx) => {
                                  const matchedSku = isSkuSpecTable
                                    ? matchRowToSku(row[0] ?? "")
                                    : undefined;
                                  const isSelectedRow = Boolean(
                                    matchedSku && activeSku && matchedSku.id === activeSku.id
                                  );

                                  return (
                                    <tr
                                      key={rIdx}
                                      onClick={
                                        matchedSku && onSelectSku
                                          ? () => onSelectSku(matchedSku.id)
                                          : undefined
                                      }
                                      className={`transition-colors ${
                                        matchedSku && onSelectSku ? "cursor-pointer" : ""
                                      } ${
                                        isSelectedRow
                                          ? "bg-emerald-500/[0.09] dark:bg-emerald-500/[0.14]"
                                          : matchedSku && onSelectSku
                                            ? "hover:bg-[#faf9f6] dark:hover:bg-white/[0.03]"
                                            : ""
                                      }`}
                                    >
                                      {row.map((cell, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className={`px-3 py-2.5 align-top leading-relaxed ${
                                            cIdx === 0
                                              ? "font-semibold text-[#09090b] dark:text-white"
                                              : "text-zinc-600 dark:text-zinc-300"
                                          }`}
                                        >
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span>{renderInlineMarkdown(cell)}</span>
                                            {cIdx === 0 && isSelectedRow && (
                                              <span className="inline-flex shrink-0 items-center rounded-full bg-[#09090b] px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#09090b]">
                                                当前已选
                                              </span>
                                            )}
                                            {cIdx === 0 &&
                                              matchedSku &&
                                              matchedSku.stockCount !== undefined &&
                                              matchedSku.stockCount !== null &&
                                              matchedSku.stockCount <= 0 && (
                                                <span className="inline-flex shrink-0 items-center rounded-full border border-red-500/30 bg-red-500/[0.1] px-2 py-0.5 font-mono text-[10px] font-bold text-red-600 dark:text-red-300">
                                                  {isEn ? "Sold Out" : "暂时缺货"}
                                                </span>
                                              )}
                                          </div>
                                        </td>
                                      ))}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      }

                      return (
                        <p
                          key={bIdx}
                          className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
                        >
                          {renderInlineMarkdown(block.text)}
                        </p>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Unified Site After-Sales & Remote Setup CTA */}
          <div className="grid gap-2.5 border-t border-black/[0.06] bg-[#faf9f6] p-4 sm:grid-cols-2 sm:p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
            <Link
              href="/tickets/new"
              className="flex items-center justify-between rounded-2xl border border-black/10 bg-white px-4 py-3 text-xs font-bold text-[#09090b] transition-colors hover:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
            >
              <span>{isEn ? "Submit After-Sales Ticket" : "需要售后？提交本站售后工单"}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              href="/remote-setup"
              className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#f4f2ec] px-4 py-3 text-xs font-bold text-[#09090b] transition-colors hover:bg-[#eae6dc] dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10"
            >
              <span>
                {isEn
                  ? "Need live help? Book free 1v1 setup"
                  : "遇到环境配置问题？预约免费 1v1 远程"}
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden rounded-[26px] border border-black/[0.08] bg-white shadow-[0_20px_50px_-30px_rgba(9,9,11,0.14)] dark:border-white/10 dark:bg-[#10121a]"
        >
        {/* Tab Bar with Framer Motion Sliding Pill */}
        <div className="border-b border-black/[0.06] bg-[#faf9f6] p-2 sm:p-2.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
            {(
              [
                { id: "steps", icon: BookOpen, label: isEn ? "Setup Guide" : "使用指南" },
                { id: "specs", icon: Cpu, label: isEn ? "2026 Specs" : "模型与规格" },
                { id: "safety", icon: AlertTriangle, label: isEn ? "Notes & Care" : "售后与须知" },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative z-10 flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl px-1.5 py-2 sm:py-2.5 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "text-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="productManualActiveTab"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-[#09090b] shadow-sm dark:bg-white"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Tab Content */}
        <div className="p-4 sm:p-6">
          <AnimatePresence mode="wait">
            {activeTab === "steps" && (
              <motion.div
                key="steps"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="min-w-0 space-y-5"
              >
                {/* Progress Bar Header */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#09090b] dark:text-white">
                    {isEn ? "Interactive Activation Checklist" : "分步实操指南（可点击勾选进度）"}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {completedCount}/{tutorialSteps.length || 3}
                  </span>
                </div>

                {/* Interactive Checkable Steps Timeline */}
                <div className="relative space-y-2.5">
                  {(tutorialSteps.length > 0
                    ? tutorialSteps
                    : [
                        "下单付款后在订单详情页自动获取卡密 / 开通凭证。",
                        "对照上方产品要求完成官网兑换或 CLI 环境变量写入。",
                        "如遇网络或配置问题，点击免费远程协助由工程师 1 对 1 调通。",
                      ]
                  ).map((stepText, idx) => {
                    const done = Boolean(checkedSteps[`legacy-${idx}`]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setCheckedSteps((prev) => ({
                            ...prev,
                            [`legacy-${idx}`]: !prev[`legacy-${idx}`],
                          }))
                        }
                        className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                          done
                            ? "border-[#09090b]/25 bg-[#f4f2ec] dark:border-white/25 dark:bg-white/[0.06]"
                            : "border-black/[0.06] bg-[#faf9f6] hover:border-black/15 hover:bg-white dark:border-white/[0.07] dark:bg-white/[0.025]"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-colors ${
                            done
                              ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                              : "border border-black/15 bg-white text-[#09090b] dark:border-white/20 dark:bg-white/10 dark:text-zinc-200"
                          }`}
                        >
                          {done ? <Check className="h-3 w-3" /> : `0${idx + 1}`}
                        </span>
                        <span
                          className={`text-xs leading-relaxed ${
                            done
                              ? "text-zinc-500 line-through dark:text-zinc-400"
                              : "text-zinc-700 dark:text-zinc-200"
                          }`}
                        >
                          {stepText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Brand-Tailored Quick CLI / Verification Snippet */}
                <div className="overflow-hidden rounded-2xl border border-black/15 bg-[#0b0d13] text-zinc-100 dark:border-white/12">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3 sm:px-3.5 py-2.5">
                    <span className="inline-flex min-w-0 flex-1 items-center gap-2 font-mono text-[11px] text-zinc-300">
                      <Terminal className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="truncate">{playbook.quickCmdTitle}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCmd}
                      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-white/15 cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          {isEn ? "Copied" : "已复制"}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          {isEn ? "Copy" : "复制命令"}
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-w-full overflow-x-auto p-3.5 font-mono text-[11px] leading-relaxed text-zinc-200">
                    <code>{playbook.quickCmd}</code>
                  </pre>
                </div>
              </motion.div>
            )}

            {activeTab === "specs" && (
              <motion.div
                key="specs"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="min-w-0 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#09090b] dark:text-white">
                    {isEn ? "2026 Frontier Model & Spec Sheet" : "2026 最新支持模型与核心规格"}
                  </p>
                  <span className="shrink-0 rounded-full border border-black/[0.08] bg-[#f4f2ec] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#09090b] dark:border-white/10 dark:bg-white/10 dark:text-zinc-200">
                    UPDATED 2026.11
                  </span>
                </div>
                <div className="grid gap-2.5">
                  {playbook.specs.map((spec) => (
                    <div
                      key={spec.k}
                      className="flex flex-col justify-between gap-1 rounded-2xl border border-black/[0.06] bg-[#faf9f6] px-4 py-3 sm:flex-row sm:items-center dark:border-white/[0.07] dark:bg-white/[0.03]"
                    >
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        {isEn ? spec.kEn : spec.k}
                      </span>
                      <span className="text-xs font-bold text-[#09090b] sm:text-right dark:text-white">
                        {isEn ? spec.vEn : spec.v}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === "safety" && (
              <motion.div
                key="safety"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-3"
              >
                {playbook.precautions.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-black/[0.06] bg-[#faf9f6] p-3.5 space-y-1 dark:border-white/[0.07] dark:bg-white/[0.03]"
                  >
                    <p className="text-xs font-bold text-[#09090b] dark:text-white">
                      {isEn ? item.titleEn : item.title}
                    </p>
                    <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isEn ? item.descEn : item.desc}
                    </p>
                  </div>
                ))}

                <Link
                  href="/remote-setup"
                  className="flex items-center justify-between rounded-2xl border border-black/10 bg-[#f4f2ec] px-4 py-3 text-xs font-bold text-[#09090b] transition-colors hover:bg-[#eae6dc] dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10"
                >
                  <span>
                    {isEn
                      ? "Need live installation help? Book free remote setup"
                      : "看不懂配置步骤？点击扫码 10 分钟免费远程装好"}
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" />
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
      )}
    </div>
  );
}
