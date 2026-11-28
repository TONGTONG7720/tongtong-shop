"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  CreditCard,
  KeyRound,
  Layers,
  Share2,
  ShieldCheck,
  Terminal,
  Users,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  FaqGuidesHub,
  type FaqPreviewItem,
  type TutorialPreviewItem,
} from "@/components/faq-guides-hub";

export type { FaqPreviewItem, TutorialPreviewItem };

type EngineKey = "CARD" | "NEWAPI" | "SHARED" | "MANUAL";

const ENGINES: {
  key: EngineKey;
  icon: typeof KeyRound;
  label: string;
  labelEn: string;
  sub: string;
  subEn: string;
  traceCmd: string;
  traceRes: string;
  traceResEn: string;
}[] = [
  {
    key: "CARD",
    icon: KeyRound,
    label: "CARD 卡密秒发",
    labelEn: "CARD Instant Keys",
    sub: "SKIP LOCKED 行锁防超卖",
    subEn: "Row-locked · Zero oversell",
    traceCmd: "SELECT id FROM CardKey FOR UPDATE SKIP LOCKED LIMIT 1",
    traceRes: "独立卡密 0.4s 事务锁定并秒发",
    traceResEn: "Unique key locked & delivered in 0.4s",
  },
  {
    key: "NEWAPI",
    icon: Cpu,
    label: "NEWAPI 实时出码",
    labelEn: "NEWAPI Live Mint",
    sub: "失败自动队列重试 3 次",
    subEn: "Live API mint · 3x auto-retry",
    traceCmd: "POST /api/redemption/ · quota=5000000 · count=1",
    traceRes: "实时直连生成专属额度兑换码",
    traceResEn: "Real-time redemption code minted",
  },
  {
    key: "SHARED",
    icon: Users,
    label: "SHARED 共享席位",
    labelEn: "SHARED Seat Pool",
    sub: "后台改密前台实时可见",
    subEn: "Live password sync & renewal",
    traceCmd: "ALLOCATE SEAT [team-pool-01] · live_sync=true",
    traceRes: "自动分座并同步实时最新登录账密",
    traceResEn: "Seat assigned with live synced credentials",
  },
  {
    key: "MANUAL",
    icon: CreditCard,
    label: "MANUAL 极速代充",
    labelEn: "MANUAL Fast Top-Up",
    sub: "支持上游供应商适配器",
    subEn: "Pluggable supplier adapters",
    traceCmd: "DISPATCH supplier::official -> emit_receipt(email)",
    traceRes: "官方渠道极速开通并邮件推回执",
    traceResEn: "Activated officially & receipt emailed",
  },
];

const AFFILIATE_TIERS = [
  { orders: 5, label: "5 单/月", labelEn: "5 / mo", payout: 79 },
  { orders: 20, label: "20 单/月", labelEn: "20 / mo", payout: 316 },
  { orders: 50, label: "50 单/月", labelEn: "50 / mo", payout: 790 },
];

export function HomeBentoFaq({
  locale,
  featuresTitle,
  faqTitle,
  viewAllLabel,
  faqs,
  tutorials = [],
}: {
  locale: string;
  featuresTitle: string;
  faqTitle: string;
  viewAllLabel: string;
  faqs: FaqPreviewItem[];
  tutorials?: TutorialPreviewItem[];
}) {
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();
  const [activeEngine, setActiveEngine] = React.useState<EngineKey>("CARD");
  const [tierIndex, setTierIndex] = React.useState(1);

  const selectedEngine = ENGINES.find((e) => e.key === activeEngine) ?? ENGINES[0];
  const selectedTier = AFFILIATE_TIERS[tierIndex];

  return (
    <>
      {/* 12-Col Architectural Monochrome Bento Grid */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        {/* Section Editorial Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
              <Layers className="h-3 w-3 text-[#09090b] dark:text-white" />
              <span className="font-mono uppercase tracking-[0.14em]">
                Architecture & Trust
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#09090b] sm:text-3xl dark:text-white">
              {featuresTitle}
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1.5 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#09090b] opacity-40 dark:bg-white" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#09090b] dark:bg-white" />
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#09090b] dark:text-white">
              99.98% SLA
            </span>
            <span className="text-zinc-400">·</span>
            <span>{isEn ? "Automated Fulfillment Online" : "全链路自动交付引擎在线"}</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Card 1 (7-col): Interactive 4-Engine Fulfillment Core */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4 }}
            className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[26px] border border-black/[0.08] bg-white p-5 shadow-[0_20px_50px_-30px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] sm:p-7 lg:col-span-7 dark:border-white/10 dark:bg-[#10121a] dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.75)]"
          >
            <div className="bg-tech-dots pointer-events-none absolute inset-0 opacity-35 dark:opacity-20" />

            <div className="relative space-y-5">
              {/* Top Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#f6f5f0] px-3 py-1 text-[11px] font-semibold text-[#09090b] dark:border-white/12 dark:bg-white/[0.08] dark:text-zinc-100">
                  <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">01</span>
                  {isEn ? "4-in-1 Automated Engine" : "4 种自动交付内核"}
                </span>
                <span className="rounded-md border border-black/[0.06] bg-white/80 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400">
                  ACID · IDEMPOTENT
                </span>
              </div>

              <div>
                <h3 className="text-[18px] sm:text-xl leading-snug text-balance font-extrabold tracking-tight text-[#09090b] dark:text-white">
                  {isEn
                    ? "One Checkout, Four Automated Pipelines"
                    : "一次付款，四种交付模式全自动闭环"}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
                  {isEn
                    ? "Row-locked card keys, real-time New-API redemption codes, live shared seat pools, and tracked managed top-ups. Click any mode to inspect its live trace."
                    : "卡密行级锁防超卖、New-API 实时接口出码、共享账号池自动分座同步新密码、代充订单回执追踪。点击下方模式可预览执行链路。"}
                </p>
              </div>

              {/* Interactive 2x2 Engine Selector */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {ENGINES.map((engine) => {
                  const Icon = engine.icon;
                  const active = activeEngine === engine.key;
                  return (
                    <button
                      key={engine.key}
                      type="button"
                      onClick={() => setActiveEngine(engine.key)}
                      className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 cursor-pointer ${
                        active
                          ? "border-[#09090b] bg-[#09090b] text-white shadow-[0_14px_28px_-14px_rgba(9,9,11,0.55)] dark:border-white dark:bg-white dark:text-[#09090b]"
                          : "border-black/[0.07] bg-[#faf9f6] text-[#09090b] hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100 dark:hover:border-white/20 dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          active
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-[#09090b]"
                            : "bg-white text-[#09090b] shadow-xs dark:bg-white/10 dark:text-zinc-100"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold">
                          {isEn ? engine.labelEn : engine.label}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            active
                              ? "text-zinc-300 dark:text-zinc-600"
                              : "text-zinc-500 dark:text-zinc-400"
                          }`}
                        >
                          {isEn ? engine.subEn : engine.sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Execution Trace Terminal Strip */}
            <div className="relative mt-5 overflow-hidden rounded-2xl border border-black/15 bg-[#0b0d13] px-4 py-3 font-mono text-[11px] text-zinc-200 dark:border-white/12">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedEngine.key}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -5 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="flex min-w-0 items-center gap-2 text-zinc-400">
                    <Terminal className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">{selectedEngine.traceCmd}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-white">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{isEn ? selectedEngine.traceResEn : selectedEngine.traceRes}</span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Card 2 (5-col): Interactive Affiliate Revenue Card */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[26px] border border-black/[0.08] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f2eee6] p-5 shadow-[0_20px_50px_-30px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] sm:p-7 lg:col-span-5 dark:border-white/10 dark:from-[#131620] dark:via-[#0e1018] dark:to-[#0a0c12] dark:shadow-[0_24px_60px_-30px_rgba(0,0,0,0.75)]"
          >
            <div className="relative space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-semibold text-[#09090b] shadow-xs dark:border-white/12 dark:bg-white/[0.08] dark:text-zinc-100">
                  <Share2 className="h-3 w-3" />
                  {isEn ? "Affiliate Program" : "一级推广代理计划"}
                </span>
                <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                  {isEn ? "MIN ¥50 ALIPAY" : "满 ¥50 提现支付宝"}
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight text-[#09090b] tabular-nums dark:text-white">
                    10%+
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/10 dark:text-zinc-200">
                    {isEn ? "Per Order" : "每单永久分成"}
                  </span>
                </div>
                <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#09090b] dark:text-white">
                  {isEn ? "Share & Earn Commission" : "分享专属链接，躺赚每单返佣"}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isEn
                    ? "30-day cookie attribution, permanent referral binding upon signup, and fast Alipay payouts after 7-day escrow."
                    : "注册自动开通推广码。30 天 Cookie 追踪，下级注册永久绑定，过 7 天冻结期满 ¥50 即可提现到支付宝。"}
                </p>
              </div>

              {/* Interactive Commission Estimator */}
              <div className="rounded-2xl border border-black/[0.07] bg-white/90 p-3.5 shadow-[0_8px_22px_-16px_rgba(9,9,11,0.14)] space-y-3 dark:border-white/10 dark:bg-white/[0.04]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-500 dark:text-zinc-400">
                    {isEn ? "Estimated monthly payout" : "月推广收益测算"}
                  </span>
                  <span className="font-mono text-sm font-extrabold text-[#09090b] tabular-nums dark:text-white">
                    ≈ ¥{selectedTier.payout}
                    <span className="text-[10px] font-normal text-zinc-400"> / 月</span>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {AFFILIATE_TIERS.map((tier, idx) => {
                    const active = idx === tierIndex;
                    return (
                      <button
                        key={tier.orders}
                        type="button"
                        onClick={() => setTierIndex(idx)}
                        className={`rounded-xl py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                          active
                            ? "bg-[#09090b] text-white shadow-xs dark:bg-white dark:text-[#09090b]"
                            : "bg-[#f4f2ec] text-zinc-600 hover:bg-[#eae6dc] hover:text-[#09090b] dark:bg-white/[0.06] dark:text-zinc-400 dark:hover:text-white"
                        }`}
                      >
                        {isEn ? tier.labelEn : tier.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Referral Link & Sculpted Black Pill CTA */}
            <div className="relative mt-5 flex items-center justify-between gap-2 rounded-2xl border border-black/[0.08] bg-white p-2 pl-4 shadow-xs dark:border-white/10 dark:bg-white/[0.05]">
              <div className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                /?aff=<span className="font-bold text-[#09090b] dark:text-white">YOUR_CODE</span>
              </div>
              <Link
                href="/register"
                className="group inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[#09090b] pl-4 pr-1.5 text-xs font-semibold text-white shadow-[0_10px_22px_-10px_rgba(9,9,11,0.5)] transition-all hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
              >
                <span>{isEn ? "Get Link" : "获取链接"}</span>
                <span className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-5" />
                  <ArrowRight className="absolute h-3.5 w-3.5 -translate-x-5 transition-transform duration-300 group-hover:translate-x-0" />
                </span>
              </Link>
            </div>
          </motion.div>

          {/* Card 3 (6-col): Guest Privacy & Zero-Friction Lookup */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="group flex min-w-0 flex-col justify-between gap-4 rounded-[24px] border border-black/[0.08] bg-white p-5 sm:p-6 shadow-[0_16px_40px_-28px_rgba(9,9,11,0.14)] transition-all duration-300 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/20 lg:col-span-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
                <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] text-white shadow-[0_10px_22px_-10px_rgba(9,9,11,0.45)] dark:bg-white dark:text-[#09090b]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h3 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
                    {isEn ? "Frictionless Guest Checkout" : "免登录极速下单与隐私查单"}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {isEn
                      ? "Checkout with just email and a lookup password. Credentials stay protected behind signed access tokens."
                      : "无需繁琐注册，填写邮箱与查询密码即可付款；卡密与账密经独立查询密码与签名 Cookie 隔离保护，随时凭单号找回。"}
                  </p>
                </div>
              </div>
              <Link
                href="/query"
                className="inline-flex self-start shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-black/[0.08] bg-[#f7f6f2] px-3 py-1 text-[11px] font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                {isEn ? "Lookup" : "去查单"}
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-black/[0.05] pt-3.5 dark:border-white/[0.07]">
              {(isEn
                ? ["Email + Query Password", "Signed Cookie Isolation", "Instant Key Retrieval"]
                : ["邮箱 + 查询密码极速购", "签名 Cookie 隐私隔离", "随时凭单号找回卡密"]
              ).map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-black/[0.06] bg-[#faf9f6] px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Card 4 (6-col): 7x24 Automated Guard & Live Telemetry */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            className="group flex min-w-0 flex-col justify-between gap-4 rounded-[24px] border border-black/[0.08] bg-white p-5 sm:p-6 shadow-[0_16px_40px_-28px_rgba(9,9,11,0.14)] transition-all duration-300 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/20 lg:col-span-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
                <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] text-white shadow-[0_10px_22px_-10px_rgba(9,9,11,0.45)] dark:bg-white dark:text-[#09090b]">
                  <Activity className="h-5 w-5" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
                      {isEn ? "24/7 Automated Guard & Alerts" : "7×24 自动守护与多渠道通知"}
                    </h3>
                    <span className="hidden items-end gap-[2px] sm:inline-flex" aria-hidden="true">
                      <span className="h-2 w-[2px] animate-pulse rounded-full bg-[#09090b] dark:bg-white" />
                      <span
                        className="h-3 w-[2px] animate-pulse rounded-full bg-[#09090b] dark:bg-white"
                        style={{ animationDelay: "180ms" }}
                      />
                      <span
                        className="h-2.5 w-[2px] animate-pulse rounded-full bg-[#09090b] dark:bg-white"
                        style={{ animationDelay: "360ms" }}
                      />
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {isEn
                      ? "Automated email receipts, seat expiry reminders 3 days ahead, Redis anti-abuse throttling, and instant ticket support."
                      : "付款自动邮件送达、共享座位到期前 3 天邮件提醒、Redis 防刷限频与全天候工单售后响应。"}
                  </p>
                </div>
              </div>
              <Link
                href="/tickets"
                className="inline-flex self-start shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full border border-black/[0.08] bg-[#f7f6f2] px-3 py-1 text-[11px] font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                {isEn ? "Tickets" : "售后工单"}
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-black/[0.05] pt-3.5 dark:border-white/[0.07]">
              {(isEn
                ? ["Instant Email Receipts", "3-Day Renewal Reminders", "Redis Anti-Abuse Guard"]
                : ["付款自动邮件送达", "到期前 3 天提醒续费", "Redis 防刷限频保护"]
              ).map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-black/[0.06] bg-[#faf9f6] px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Interactive Playbooks & Categorized FAQ Knowledge Hub */}
      <FaqGuidesHub
        locale={locale}
        faqTitle={faqTitle}
        viewAllLabel={viewAllLabel}
        faqs={faqs}
        tutorials={tutorials}
      />
    </>
  );
}
