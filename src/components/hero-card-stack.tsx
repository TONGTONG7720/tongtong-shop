"use client";

import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Wifi, CheckCircle2, Sparkles } from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";

interface MetalCardSpec {
  id: string;
  tabLabel: string;
  brand: "claude" | "openai" | "gemini";
  issuer: string;
  title: string;
  tier: string;
  number: string;
  metaLeftLabel: string;
  metaLeftValue: string;
  metaRightLabel: string;
  metaRightValue: string;
  isLightSurface: boolean;
  background: string;
  borderColor: string;
  accentColor: string;
  glowColor: string;
}

const METAL_CARDS: MetalCardSpec[] = [
  {
    id: "claude",
    tabLabel: "Claude Code",
    brand: "claude",
    issuer: "ANTHROPIC PRO",
    title: "Claude Code Pro",
    tier: "OPUS 5.5 · SONNET",
    number: "4600  ••••  8821  PRO",
    metaLeftLabel: "FULFILLMENT",
    metaLeftValue: "官方代充 / 秒级回执",
    metaRightLabel: "STATUS",
    metaRightValue: "INSTANT",
    isLightSurface: false,
    background:
      "linear-gradient(135deg, #1a1412 0%, #2a1d17 44%, #151214 78%, #0e0d11 100%)",
    borderColor: "rgba(232, 152, 118, 0.36)",
    accentColor: "#E58A6C",
    glowColor: "rgba(217, 119, 87, 0.32)",
  },
  {
    id: "codex",
    tabLabel: "OpenAI Codex",
    brand: "openai",
    issuer: "OPENAI MEMBER",
    title: "Codex & Plus",
    tier: "GPT-6.2 ASTRA",
    number: "6200  ••••  9410  VIP",
    metaLeftLabel: "FULFILLMENT",
    metaLeftValue: "卡密秒发 / Team 拼车",
    metaRightLabel: "SYNC",
    metaRightValue: "LIVE SEAT",
    isLightSurface: false,
    background:
      "linear-gradient(135deg, #0b1412 0%, #102620 46%, #0c1416 80%, #090b10 100%)",
    borderColor: "rgba(42, 208, 165, 0.35)",
    accentColor: "#24D1A5",
    glowColor: "rgba(16, 163, 127, 0.3)",
  },
  {
    id: "newapi",
    tabLabel: "New-API 钛金卡",
    brand: "gemini",
    issuer: "DEVELOPER RELAY",
    title: "New-API Credits",
    tier: "MULTI-MODEL",
    number: "1000  ••••  500W  API",
    metaLeftLabel: "MODELS",
    metaLeftValue: "Claude · Codex · Gemini",
    metaRightLabel: "MINT",
    metaRightValue: "REALTIME",
    isLightSurface: true,
    background:
      "linear-gradient(135deg, #f8f7f3 0%, #ebe8df 42%, #dcd8cd 78%, #e9e6de 100%)",
    borderColor: "rgba(15, 15, 18, 0.16)",
    accentColor: "#111114",
    glowColor: "rgba(160, 155, 145, 0.32)",
  },
];

const LIVE_FEED = [
  { zh: "刚刚 · ChatGPT Plus 兑换码自动发卡完成 (0.7s)", en: "Just now · ChatGPT Plus key delivered (0.7s)" },
  { zh: "1 分钟前 · Claude Code Pro 官方代充已发送回执", en: "1m ago · Claude Pro top-up receipt sent" },
  { zh: "2 分钟前 · ChatGPT Team 拼车席位已分配实时账密", en: "2m ago · Team shared seat assigned live" },
  { zh: "3 分钟前 · New-API $10 兑换码实时生成成功", en: "3m ago · New-API $10 code minted live" },
];

export function HeroCardStack({ locale }: { locale: string }) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [feedIdx, setFeedIdx] = React.useState(0);
  const [hovered, setHovered] = React.useState(false);
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0, gx: 50, gy: 30 });

  React.useEffect(() => {
    if (prefersReducedMotion || hovered) return;
    const t = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % METAL_CARDS.length);
    }, 4200);
    return () => clearInterval(t);
  }, [prefersReducedMotion, hovered]);

  React.useEffect(() => {
    if (prefersReducedMotion) return;
    const t = setInterval(() => {
      setFeedIdx((prev) => (prev + 1) % LIVE_FEED.length);
    }, 3200);
    return () => clearInterval(t);
  }, [prefersReducedMotion]);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: -(py - 0.5) * 14,
      ry: (px - 0.5) * 16,
      gx: px * 100,
      gy: py * 100,
    });
  }

  function handleMouseLeave() {
    setHovered(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 });
  }

  const activeCard = METAL_CARDS[activeIdx];

  return (
    <div className="relative mx-auto w-full max-w-[430px] pt-2 lg:pt-6">
      {/* Soft ambient halo behind card stack */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(circle at 55% 45%, ${activeCard.glowColor}, transparent 68%)`,
        }}
      />

      {/* 3D Card Stage */}
      <div
        className="relative h-[236px] sm:h-[304px] w-full select-none"
        style={{ perspective: "1200px" }}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {METAL_CARDS.map((card, idx) => {
          const offset = (idx - activeIdx + METAL_CARDS.length) % METAL_CARDS.length;
          const isFront = offset === 0;

          // Stack positions: 0 = front, 1 = middle-back, 2 = deep-back
          const yOffset = offset === 0 ? 12 : offset === 1 ? -10 : -30;
          const xOffset = offset === 0 ? 0 : offset === 1 ? 14 : 26;
          const scale = offset === 0 ? 1 : offset === 1 ? 0.94 : 0.88;
          const rotateZ = offset === 0 ? 0 : offset === 1 ? 2.4 : 4.6;
          const zIndex = METAL_CARDS.length - offset;
          const opacity = offset === 0 ? 1 : offset === 1 ? 0.86 : 0.62;

          return (
            <motion.div
              key={card.id}
              onClick={() => !isFront && setActiveIdx(idx)}
              animate={
                prefersReducedMotion
                  ? { y: yOffset, x: xOffset, scale, opacity, rotateZ }
                  : {
                      y: yOffset,
                      x: xOffset,
                      scale,
                      opacity,
                      rotateZ,
                      rotateX: isFront ? tilt.rx : 0,
                      rotateY: isFront ? tilt.ry : 0,
                    }
              }
              transition={{
                type: "spring",
                stiffness: isFront && hovered ? 280 : 210,
                damping: isFront && hovered ? 24 : 26,
              }}
              style={{
                zIndex,
                background: card.background,
                borderColor: card.borderColor,
                transformStyle: "preserve-3d",
              }}
              className={`absolute inset-x-0 top-5 sm:top-6 mx-auto aspect-[1.586/1] w-[90%] sm:w-[94%] overflow-hidden rounded-[22px] border p-4 sm:p-6 shadow-[0_26px_60px_-20px_rgba(0,0,0,0.45)] ${
                isFront ? "cursor-default" : "cursor-pointer"
              }`}
            >
              {/* Brushed metallic hairline micro-texture */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.14]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(125deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 6px)",
                }}
              />

              {/* Cursor-following holographic specular sheen */}
              {isFront && !prefersReducedMotion && (
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: hovered ? 0.85 : 0.35,
                    background: card.isLightSurface
                      ? `radial-gradient(300px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.9), transparent 62%)`
                      : `radial-gradient(300px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.22), ${card.glowColor} 35%, transparent 68%)`,
                  }}
                />
              )}

              {/* Subtle top glass bevel */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{
                  background: card.isLightSurface
                    ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.95), transparent)"
                    : "linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)",
                }}
              />

              {/* Card interior layout */}
              <div
                className={`relative z-10 flex h-full flex-col justify-between ${
                  card.isLightSurface ? "text-[#0e0f12]" : "text-zinc-100"
                }`}
              >
                {/* Top row: Brand emblem + Issuer + Contactless icon */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <div
                      className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border backdrop-blur ${
                        card.isLightSurface
                          ? "border-black/10 bg-black/[0.04]"
                          : "border-white/15 bg-white/[0.06]"
                      }`}
                      style={{ color: card.accentColor }}
                    >
                      <BrandIcon brand={card.brand} className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`truncate font-mono text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] ${
                          card.isLightSurface ? "text-zinc-500" : "text-zinc-400"
                        }`}
                      >
                        {card.issuer}
                      </p>
                      <p className="whitespace-nowrap text-[14px] sm:text-[16px] font-bold tracking-tight">
                        {card.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <span
                      className={`whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[9px] sm:text-[10px] font-semibold tracking-wide ${
                        card.isLightSurface
                          ? "border-black/15 bg-black/[0.05] text-zinc-800"
                          : "border-white/15 bg-white/[0.07] text-zinc-200"
                      }`}
                    >
                      {card.tier}
                    </span>
                    <Wifi
                      className={`hidden sm:block h-4 w-4 rotate-90 ${
                        card.isLightSurface ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    />
                  </div>
                </div>

                {/* Middle row: Precision Silicon Chip + Card Number */}
                <div className="flex items-center justify-between gap-3 sm:gap-4">
                  <SiliconChip light={card.isLightSurface} />
                  <p
                    className={`whitespace-nowrap font-mono text-[11px] tracking-[0.14em] sm:text-sm sm:tracking-[0.22em] ${
                      card.isLightSurface ? "text-zinc-700" : "text-zinc-300/90"
                    }`}
                  >
                    {card.number}
                  </p>
                </div>

                {/* Bottom row: Fulfillment & Active badge */}
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p
                      className={`font-mono text-[9px] tracking-[0.18em] ${
                        card.isLightSurface ? "text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      {card.metaLeftLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] sm:text-xs font-medium">{card.metaLeftValue}</p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-mono text-[9px] tracking-[0.18em] ${
                        card.isLightSurface ? "text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      {card.metaRightLabel}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] sm:text-xs font-semibold text-[#10A37F]">
                      <CheckCircle2 className="h-3 w-3" />
                      {card.metaRightValue}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Minimal Interactive Card Switcher Pills */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        {METAL_CARDS.map((card, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 sm:px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                active
                  ? "border-[var(--foreground)]/25 bg-[var(--foreground)] text-[var(--background)] shadow-sm"
                  : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    idx === 0 ? "#D97757" : idx === 1 ? "#10A37F" : active ? "#a1a1aa" : "#71717a",
                }}
              />
              {card.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Live Fulfillment Ticker Capsule */}
      <div className="mt-3.5 flex justify-center">
        <div className="glass-panel inline-flex h-8 max-w-full items-center gap-2 overflow-hidden rounded-full border border-[var(--border)] px-3.5 text-[11px] text-[var(--muted-foreground)]">
          <Sparkles className="h-3 w-3 shrink-0 text-[#10A37F]" />
          <div className="relative h-4 w-[235px] sm:w-[305px] overflow-hidden">
            <AnimatePresence initial={false}>
              <motion.span
                key={feedIdx}
                initial={prefersReducedMotion ? false : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { y: -14, opacity: 0 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 truncate whitespace-nowrap font-medium text-[var(--foreground)]/85"
              >
                {locale === "en" ? LIVE_FEED[feedIdx].en : LIVE_FEED[feedIdx].zh}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function SiliconChip({ light }: { light: boolean }) {
  return (
    <div
      className={`h-8 w-11 rounded-lg border p-1 ${
        light
          ? "border-zinc-400/50 bg-gradient-to-br from-zinc-200 via-zinc-300 to-zinc-200"
          : "border-amber-200/30 bg-gradient-to-br from-amber-200/45 via-amber-100/20 to-amber-400/30"
      }`}
    >
      <div
        className={`grid h-full w-full grid-cols-3 grid-rows-2 gap-px rounded-[3px] overflow-hidden ${
          light ? "bg-zinc-400/40" : "bg-black/35"
        }`}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <span
            key={i}
            className={light ? "bg-zinc-100/80" : "bg-amber-100/20"}
          />
        ))}
      </div>
    </div>
  );
}
