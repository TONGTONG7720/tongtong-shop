"use client";

import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BrandIcon } from "@/components/brand-icon";
import { HeroCardStack } from "@/components/hero-card-stack";

const ROTATING_BRANDS = {
  zh: ["Claude Code", "OpenAI Codex", "ChatGPT Plus", "New-API 额度"],
  en: ["Claude Code", "OpenAI Codex", "ChatGPT Team", "New-API Credits"],
} as const;

const ECOSYSTEM_ITEMS = [
  { brand: "claude", name: "Claude Code CLI", tag: "Pro / Max 代充" },
  { brand: "openai", name: "OpenAI Codex", tag: "Plus 兑换码秒发" },
  { brand: "openai", name: "ChatGPT Team", tag: "独立拼车席位" },
  { brand: "gemini", name: "Gemini Pro", tag: "API 聚合中转" },
  { brand: "cursor", name: "Cursor AI", tag: "开发者会员" },
  { brand: "claude", name: "New-API Relay", tag: "实时出码充值" },
];

export function HeroTerminal({
  badge,
  title,
  subtitle,
  ctaBrowse,
  ctaQuery,
}: {
  badge: string;
  title: string;
  subtitle: string;
  ctaBrowse: string;
  ctaQuery: string;
  terminalTitle?: string;
}) {
  const locale = useLocale();
  const prefersReducedMotion = useReducedMotion();
  const [wordIdx, setWordIdx] = React.useState(0);

  const rotatingWords = locale === "en" ? ROTATING_BRANDS.en : ROTATING_BRANDS.zh;

  React.useEffect(() => {
    if (prefersReducedMotion) return;
    const id = setInterval(() => {
      setWordIdx((prev) => (prev + 1) % rotatingWords.length);
    }, 2600);
    return () => clearInterval(id);
  }, [prefersReducedMotion, rotatingWords.length]);

  return (
    <section className="relative overflow-hidden pt-6 pb-4 md:pt-16 md:pb-10">
      <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 lg:grid-cols-12 lg:gap-10">
        {/* Left editorial column */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="min-w-0 space-y-5 sm:space-y-6 text-center lg:col-span-7 lg:text-left"
        >
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs backdrop-blur-md shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10A37F] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#10A37F]" />
              </span>
              <span className="font-medium text-[var(--foreground)]">{badge}</span>
            </div>
            <Link
              href="/remote-setup"
              className="group inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-3 py-1.5 text-[11px] font-medium text-white transition-all hover:bg-[#27272a] dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
            >
              <span>{locale === "en" ? "Free 1v1 Remote Setup" : "购会员免费 1v1 远程搭环境"}</span>
              <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          <h1
            className="text-[1.5rem] font-bold tracking-tight text-[var(--foreground)] sm:text-4xl lg:text-[2.65rem] xl:text-[2.85rem] leading-[1.24]"
            aria-label={title}
          >
            <motion.span
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.45 }}
              className="flex flex-nowrap items-baseline justify-center lg:justify-start gap-2 sm:gap-2.5 whitespace-nowrap"
            >
              <span className="shrink-0">{locale === "en" ? "Unlock" : "极速解锁"}</span>
              <span className="relative inline-grid align-bottom overflow-hidden pb-1">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={rotatingWords[wordIdx]}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { y: "90%", opacity: 0, filter: "blur(4px)" }
                    }
                    animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { y: "-90%", opacity: 0, filter: "blur(4px)" }
                    }
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="col-start-1 row-start-1 inline-block whitespace-nowrap text-[var(--foreground)]"
                  >
                    {rotatingWords[wordIdx]}
                  </motion.span>
                </AnimatePresence>
                <motion.span
                  key={`bar-${wordIdx}`}
                  initial={prefersReducedMotion ? false : { scaleX: 0, opacity: 0.4 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "left" }}
                  className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[var(--foreground)]/85"
                />
              </span>
            </motion.span>

            <motion.span
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="mt-1.5 block text-[var(--foreground)]"
            >
              {locale === "en" ? "& Mainstream AI Pro Plans" : "与主流 AI 开发者会员"}
            </motion.span>
          </h1>

          <p className="mx-auto lg:mx-0 max-w-xl text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
            {subtitle}
          </p>

          {/* Flagship Monochrome Sculpted Pill CTAs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center lg:justify-start gap-2.5 sm:gap-3.5 pt-1">
            <a
              href="#catalog"
              className="btn-shimmer group inline-flex h-11 sm:h-12 items-center justify-between sm:justify-start gap-3.5 rounded-full bg-[#09090b] pl-5 sm:pl-6 pr-2 text-sm font-semibold text-white shadow-[0_14px_30px_-12px_rgba(9,9,11,0.55),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] hover:shadow-[0_20px_38px_-12px_rgba(9,9,11,0.65)] active:scale-[0.98] dark:bg-[#f4f4f6] dark:text-[#09090b] dark:hover:bg-white dark:shadow-[0_14px_32px_-12px_rgba(255,255,255,0.22)]"
            >
              <span>{ctaBrowse}</span>
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] shadow-sm transition-transform duration-300 group-hover:scale-105 dark:bg-[#09090b] dark:text-white">
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
                <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
              </span>
            </a>

            <Link
              href="/query"
              className="group inline-flex h-11 sm:h-12 items-center justify-center sm:justify-start gap-2.5 rounded-full border border-black/14 bg-white/75 px-5 text-sm font-medium text-[#09090b] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-black/35 hover:bg-white hover:shadow-[0_10px_24px_-14px_rgba(0,0,0,0.2)] active:scale-[0.98] dark:border-white/15 dark:bg-white/[0.05] dark:text-zinc-100 dark:hover:border-white/35 dark:hover:bg-white/[0.1]"
            >
              <Search className="h-4 w-4 text-zinc-500 transition-colors group-hover:text-[var(--foreground)]" />
              <span>{ctaQuery}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--foreground)]" />
            </Link>
          </div>

          {/* Minimalist Architectural Telemetry Strip (No Clunky Box) */}
          <div className="mx-auto w-full max-w-[540px] pt-4 sm:pt-5 lg:mx-0">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-6 border-t border-black/10 pt-4 sm:pt-5 dark:border-white/10">
              {/* Stat 1: Animated latency + live monochrome waveform */}
              <div className="min-w-0 space-y-1">
                <div className="flex items-center justify-center lg:justify-start gap-1.5 sm:gap-2">
                  <span className="font-sans text-xl font-bold tracking-tight text-[var(--foreground)] tabular-nums sm:text-[1.7rem]">
                    0.8<span className="ml-0.5 text-xs sm:text-sm font-semibold text-[var(--muted-foreground)]">s</span>
                  </span>
                  <span className="inline-flex items-end gap-[2px] h-3.5 pb-0.5" aria-hidden="true">
                    <motion.span
                      animate={prefersReducedMotion ? undefined : { height: ["35%", "100%", "45%"] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                      className="w-[2px] rounded-full bg-[var(--foreground)]/70"
                      style={{ height: "60%" }}
                    />
                    <motion.span
                      animate={prefersReducedMotion ? undefined : { height: ["90%", "30%", "85%"] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.25 }}
                      className="w-[2px] rounded-full bg-[var(--foreground)]"
                      style={{ height: "90%" }}
                    />
                    <motion.span
                      animate={prefersReducedMotion ? undefined : { height: ["45%", "80%", "35%"] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                      className="w-[2px] rounded-full bg-[var(--foreground)]/50"
                      style={{ height: "45%" }}
                    />
                  </span>
                </div>
                <p className="whitespace-nowrap text-[11px] sm:text-xs font-medium text-[var(--foreground)]/80">
                  {locale === "en" ? "Instant Delivery" : "极速自动发卡"}
                </p>
                <p className="whitespace-nowrap font-mono text-[9.5px] sm:text-[10px] leading-tight tracking-tight sm:tracking-normal text-[var(--muted-foreground)]">
                  24/7 AUTO-SYNC
                </p>
              </div>

              {/* Stat 2: 4 Modes */}
              <div className="min-w-0 space-y-1 border-l border-black/8 pl-2.5 sm:pl-5 dark:border-white/8">
                <div className="font-sans text-xl font-bold tracking-tight text-[var(--foreground)] tabular-nums sm:text-[1.7rem]">
                  4<span className="ml-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">Modes</span>
                </div>
                <p className="whitespace-nowrap text-[11px] sm:text-xs font-medium text-[var(--foreground)]/80">
                  {locale === "en" ? "Full Fulfillment" : "全场景交付"}
                </p>
                <p className="whitespace-nowrap text-[9.5px] sm:text-[10px] leading-tight tracking-tight sm:tracking-normal text-[var(--muted-foreground)]">
                  卡密·代充·拼车·API
                </p>
              </div>

              {/* Stat 3: Affiliate link */}
              <Link
                href="/user/affiliate"
                className="group block min-w-0 space-y-1 border-l border-black/8 pl-2.5 sm:pl-5 dark:border-white/8"
              >
                <div className="flex items-center justify-center lg:justify-start gap-0.5 sm:gap-1 font-sans text-xl font-bold tracking-tight text-[var(--foreground)] tabular-nums sm:text-[1.7rem]">
                  <span>10%</span>
                  <span className="text-xs sm:text-sm font-semibold text-[var(--muted-foreground)]">+</span>
                  <ArrowUpRight className="ml-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[var(--muted-foreground)] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--foreground)]" />
                </div>
                <p className="whitespace-nowrap text-[11px] sm:text-xs font-medium text-[var(--foreground)]/80 group-hover:underline underline-offset-4">
                  {locale === "en" ? "Affiliate Reward" : "推广返佣提现"}
                </p>
                <p className="whitespace-nowrap font-mono text-[9.5px] sm:text-[10px] leading-tight tracking-tight sm:tracking-normal text-[var(--muted-foreground)]">
                  ALIPAY PAYOUT
                </p>
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Right 3D Holographic Metal AI Membership Card Stack */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="min-w-0 lg:col-span-5"
        >
          <HeroCardStack locale={locale} />
        </motion.div>
      </div>

      {/* Seamless Ecosystem Marquee */}
      <div className="relative mt-10 sm:mt-14 border-y border-[var(--border)] bg-[var(--card)]/35 py-3.5 backdrop-blur-sm overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[var(--background)] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[var(--background)] to-transparent" />
        <div className="animate-marquee flex items-center gap-4">
          {[...ECOSYSTEM_ITEMS, ...ECOSYSTEM_ITEMS].map((item, i) => (
            <div
              key={`${item.name}-${i}`}
              className="flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-1.5 text-xs shrink-0"
            >
              <span
                className={
                  item.brand === "claude"
                    ? "text-[#D97757]"
                    : item.brand === "openai"
                      ? "text-[#10A37F]"
                      : item.brand === "gemini"
                        ? "text-sky-400"
                        : "text-violet-400"
                }
              >
                <BrandIcon brand={item.brand} className="h-3.5 w-3.5" />
              </span>
              <span className="font-semibold text-[var(--foreground)]">{item.name}</span>
              <span className="text-[11px] text-[var(--muted-foreground)]">· {item.tag}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
