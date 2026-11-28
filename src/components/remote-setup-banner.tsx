"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Cpu,
  Laptop,
  MonitorSmartphone,
  QrCode,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { RemoteSetupSettings } from "@/server/settings";

export function RemoteSetupBanner({
  settings,
  locale,
}: {
  settings: RemoteSetupSettings;
  locale: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  if (!settings.enabled) return null;

  const isEn = locale === "en";

  const perks = isEn
    ? [
        { icon: Terminal, title: "Claude Code CLI", desc: "Node, CLI & proxy fully tuned" },
        { icon: Cpu, title: "Codex & ChatGPT", desc: "Web & desktop ready to run" },
        { icon: Sparkles, title: "Cursor / API Env", desc: "Relay keys & IDE wired up" },
        { icon: Laptop, title: "Win & macOS Free", desc: "Live 1-on-1 screen setup" },
      ]
    : [
        { icon: Terminal, title: "Claude Code CLI", desc: "环境、终端与代理全套调通" },
        { icon: Cpu, title: "OpenAI Codex / ChatGPT", desc: "客户端与网页登录即用" },
        { icon: Sparkles, title: "Cursor / API 环境变量", desc: "密钥与中转配置一键接好" },
        { icon: Laptop, title: "Win / macOS 全免费", desc: "10 分钟全程可视装机调试" },
      ];

  const steps = isEn
    ? [
        { n: "01", t: "Purchase Any AI Plan", s: "Receive your order number & key instantly" },
        { n: "02", t: "Scan QR & Add Engineer", s: "Send your order ID & OS (Windows / macOS)" },
        { n: "03", t: "Ready in 10 Minutes", s: `Live setup via ${settings.supportTools}` },
      ]
    : [
        { n: "01", t: "选购任意 AI 会员", s: "付款秒获订单号与卡密 / 账号" },
        { n: "02", t: "扫码添加专属技术好友", s: "发送订单号与系统，无需折腾教程" },
        { n: "03", t: "10 分钟远程装好测通", s: `支持 ${settings.supportTools}` },
      ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[28px] border border-black/[0.08] bg-gradient-to-br from-[#ffffff] via-[#fbfaf7] to-[#f3efe8] p-5 text-[#09090b] shadow-[0_28px_70px_-32px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-10 dark:border-white/10 dark:from-[#12141c] dark:via-[#0d0f16] dark:to-[#090b10] dark:text-zinc-100 dark:shadow-[0_32px_80px_-30px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)]"
      >
        {/* Subtle top hairline specular sheen */}
        <div
          className="pointer-events-none absolute inset-x-10 top-0 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(9,9,11,0.14) 50%, transparent 100%)",
          }}
        />
        {/* Subtle studio architecture dot matrix & warm porcelain lighting */}
        <div className="bg-tech-dots pointer-events-none absolute inset-0 opacity-45 dark:opacity-25" />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full blur-[110px]"
          style={{
            background:
              "radial-gradient(circle, rgba(217,119,87,0.13) 0%, rgba(217,119,87,0.03) 50%, transparent 72%)",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full blur-[110px]"
          style={{
            background:
              "radial-gradient(circle, rgba(161,152,135,0.16) 0%, transparent 70%)",
          }}
        />

        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Left: Editorial Ceramic Typography & Sculpted Obsidian Pill CTA */}
          <div className="min-w-0 space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-[0_2px_10px_-4px_rgba(9,9,11,0.08)] backdrop-blur dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                <Sparkles className="h-2.5 w-2.5" />
              </span>
              <span>
                {isEn
                  ? "Exclusive Store Perk · Free 1-on-1 Remote Setup"
                  : "本店独家免费服务 · 购会员即送 1 对 1 远程搭环境"}
              </span>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl leading-snug font-extrabold tracking-tight text-[#09090b] sm:text-[32px] sm:leading-[1.22] dark:text-white">
                {isEn ? (
                  <>
                    New to AI Setup?
                    <br />
                    We Configure Everything Remotely for Free
                  </>
                ) : (
                  <>
                    买了不会配置环境？
                    <br />
                    我们免费帮你远程装好，到手即用
                  </>
                )}
              </h2>

              <p className="max-w-xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
                {isEn
                  ? "Skip complex proxies, CLI errors, and API keys. Scan to connect after checkout—our engineer installs and verifies your AI environment live."
                  : "无需自己折腾节点、CLI 报错或 API 环境变量。下单后扫码加好友，工程师全程桌面可视帮你装好并实测可用。"}
              </p>
            </div>

            {/* Clean Architectural 2x2 Capability Grid (No cluttered green pills) */}
            <div className="grid gap-3 sm:grid-cols-2">
              {perks.map((perk) => {
                const Icon = perk.icon;
                return (
                  <div
                    key={perk.title}
                    className="flex items-start gap-3 rounded-2xl border border-black/[0.06] bg-white/70 px-3.5 py-3 backdrop-blur-sm transition-colors hover:border-black/[0.12] hover:bg-white dark:border-white/[0.07] dark:bg-white/[0.03] dark:hover:border-white/15 dark:hover:bg-white/[0.05]"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/[0.06] bg-[#f6f4ef] text-[#09090b] dark:border-white/10 dark:bg-white/[0.08] dark:text-zinc-100">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#09090b] dark:text-zinc-100">
                        {perk.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                        {perk.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sculpted Pure-Black CTA Pill (matches Hero CTA design system) */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              <Link
                href="/remote-setup"
                className="btn-shimmer group inline-flex h-11 sm:h-12 w-full sm:w-auto items-center justify-between sm:justify-start gap-3 rounded-full bg-[#09090b] pl-5 sm:pl-6 pr-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shadow-[0_18px_36px_-14px_rgba(9,9,11,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] hover:shadow-[0_22px_42px_-14px_rgba(9,9,11,0.58)] active:scale-[0.98] dark:bg-white dark:text-[#09090b] dark:shadow-[0_18px_36px_-14px_rgba(255,255,255,0.22)] dark:hover:bg-zinc-100"
              >
                <span className="inline-flex items-center gap-2.5">
                  <QrCode className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn ? "Scan QR · Book Free Setup" : "扫码加好友 · 免费预约远程安装"}
                  </span>
                </span>
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
                  <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
                </span>
              </Link>

              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Clock className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                {settings.serviceHours}
              </span>
            </div>
          </div>

          {/* Right: Elevated Porcelain Concierge Step Card */}
          <div className="min-w-0 lg:col-span-5">
            <div className="overflow-hidden rounded-[22px] border border-black/[0.08] bg-white/95 shadow-[0_24px_56px_-26px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-xl dark:border-white/10 dark:bg-[#131620]/90 dark:shadow-[0_24px_56px_-26px_rgba(0,0,0,0.65)]">
              {/* Card Header */}
              <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-3.5 sm:px-5 sm:py-4 dark:border-white/[0.08]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                    <MonitorSmartphone className="h-3.5 w-3.5" />
                  </span>
                  <span className="whitespace-nowrap text-xs font-bold tracking-tight text-[#09090b] dark:text-white">
                    {isEn ? "1-on-1 Concierge Flow" : "1 对 1 远程协助流程"}
                  </span>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-black/[0.08] bg-[#f5f3ee] px-2 sm:px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#09090b] dark:border-white/10 dark:bg-white/10 dark:text-zinc-100">
                  FREE · 0 元附赠
                </span>
              </div>

              {/* Connected Vertical Timeline */}
              <div className="relative px-4 py-4 sm:px-5 sm:py-5">
                {/* Vertical hairline rail */}
                <div
                  className="pointer-events-none absolute bottom-10 left-[27px] sm:left-[31px] top-9 w-px bg-gradient-to-b from-black/15 via-black/10 to-transparent dark:from-white/20 dark:via-white/10"
                  aria-hidden="true"
                />

                <div className="space-y-4">
                  {steps.map((step, index) => (
                    <div key={step.n} className="relative flex items-start gap-3.5">
                      <span
                        className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-colors ${
                          index === 0
                            ? "bg-[#09090b] text-white shadow-sm dark:bg-white dark:text-[#09090b]"
                            : "border border-black/15 bg-white text-[#09090b] dark:border-white/20 dark:bg-[#181c28] dark:text-zinc-100"
                        }`}
                      >
                        {step.n}
                      </span>
                      <div className="flex-1 rounded-xl border border-black/[0.05] bg-[#faf9f6] px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <p className="text-xs font-semibold text-[#09090b] dark:text-zinc-100">
                          {step.t}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {step.s}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clickable Trust & QR Preview Strip */}
              <Link
                href="/remote-setup"
                className="group flex items-center justify-between gap-3 border-t border-black/[0.06] bg-[#f7f5f0] px-5 py-3.5 transition-colors hover:bg-[#f0ede5] dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
              >
                <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#09090b] dark:text-zinc-200" />
                  <span>
                    {isEn
                      ? "100% visible screen · Verified before wrap-up"
                      : "全程桌面可视，实测可用后再结束远程"}
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#09090b] dark:text-white">
                  {isEn ? "QR" : "去扫码"}
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
