"use client";

import * as React from "react";
import { Award, Crown, Flame, Gem, Shield, Sparkles, Star, Zap } from "lucide-react";
import { getVipTierByLevel } from "@/lib/vip-tiers";

export type VipBadgeSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<VipBadgeSize, { wrap: string; icon: string; code: string; title: string }> = {
  xs: {
    wrap: "gap-1 px-2 py-0.5 text-[10px] rounded-full",
    icon: "h-2.5 w-2.5",
    code: "font-mono font-extrabold tracking-tight",
    title: "font-semibold",
  },
  sm: {
    wrap: "gap-1.5 px-2.5 py-1 text-[11px] rounded-full",
    icon: "h-3 w-3",
    code: "font-mono font-extrabold tracking-tight",
    title: "font-semibold",
  },
  md: {
    wrap: "gap-1.5 px-3 py-1.5 text-xs rounded-full",
    icon: "h-3.5 w-3.5",
    code: "font-mono font-extrabold tracking-wide",
    title: "font-bold",
  },
  lg: {
    wrap: "gap-2 px-4 py-2 text-sm rounded-2xl",
    icon: "h-4 w-4",
    code: "font-mono font-black tracking-wide",
    title: "font-bold",
  },
};

function getTierVisuals(level: number) {
  const clamped = Math.max(1, Math.min(10, Math.floor(level || 1)));
  switch (clamped) {
    case 1:
      return {
        Icon: Shield,
        containerClass:
          "border border-slate-300/80 bg-gradient-to-r from-slate-100 to-zinc-200 text-slate-800 dark:border-slate-500/40 dark:from-slate-800/90 dark:to-zinc-800/90 dark:text-slate-100",
        ringColor: "",
        iconClass: "text-slate-600 dark:text-slate-300",
        sweep: false,
        pulse: false,
        halo: false,
      };
    case 2:
      return {
        Icon: Star,
        containerClass:
          "border border-emerald-400/50 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 text-emerald-900 dark:border-emerald-500/40 dark:from-emerald-950/90 dark:to-teal-900/80 dark:text-emerald-200",
        ringColor: "",
        iconClass: "text-emerald-600 dark:text-emerald-400",
        sweep: false,
        pulse: false,
        halo: false,
      };
    case 3:
      return {
        Icon: Zap,
        containerClass:
          "vip-badge-sweep border border-sky-400/60 bg-gradient-to-r from-sky-500/15 via-cyan-400/20 to-sky-500/15 text-sky-900 dark:border-sky-400/50 dark:from-sky-950 dark:to-cyan-900/85 dark:text-sky-100",
        ringColor: "",
        iconClass: "text-sky-600 dark:text-sky-300",
        sweep: true,
        pulse: false,
        halo: false,
      };
    case 4:
      return {
        Icon: Award,
        containerClass:
          "vip-badge-sweep vip-gradient-flow border border-indigo-400/60 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-500 text-white shadow-xs",
        ringColor: "",
        iconClass: "text-indigo-100",
        sweep: true,
        pulse: false,
        halo: false,
      };
    case 5:
      return {
        Icon: Gem,
        containerClass:
          "vip-badge-sweep vip-gradient-flow border border-violet-400/65 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-sm",
        ringColor: "",
        iconClass: "text-violet-100",
        sweep: true,
        pulse: false,
        halo: false,
      };
    case 6:
      return {
        Icon: Sparkles,
        containerClass:
          "vip-badge-sweep vip-gradient-flow border border-amber-300/70 bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 text-zinc-950 shadow-sm",
        ringColor: "",
        iconClass: "text-zinc-950",
        sweep: true,
        pulse: false,
        halo: false,
      };
    case 7:
      return {
        Icon: Flame,
        containerClass:
          "vip-badge-sweep vip-gradient-flow vip-aura-pulse border border-rose-300/70 bg-gradient-to-r from-rose-600 via-pink-500 to-orange-500 text-white",
        ringColor: "",
        iconClass: "text-rose-100",
        sweep: true,
        pulse: true,
        halo: false,
      };
    case 8:
      return {
        Icon: Flame,
        containerClass:
          "vip-badge-sweep vip-gradient-flow vip-aura-pulse border border-orange-300/75 bg-gradient-to-r from-red-700 via-orange-600 to-amber-500 text-white",
        ringColor: "conic-gradient(from 0deg, #f97316, #fbbf24, #ef4444, #f97316)",
        iconClass: "text-amber-200",
        sweep: true,
        pulse: true,
        halo: true,
      };
    case 9:
      return {
        Icon: Crown,
        containerClass:
          "vip-badge-sweep vip-gradient-flow vip-aura-pulse border border-cyan-200/70 bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-600 text-white",
        ringColor: "conic-gradient(from 0deg, #10b981, #06b6d4, #8b5cf6, #f59e0b, #10b981)",
        iconClass: "text-amber-200",
        sweep: true,
        pulse: true,
        halo: true,
      };
    default: // 10 - Obsidian Black-Gold Supreme
      return {
        Icon: Crown,
        containerClass:
          "vip-badge-sweep vip-gradient-flow vip-aura-pulse border border-amber-300/80 bg-gradient-to-r from-[#09090b] via-[#272013] to-[#09090b] text-amber-200",
        ringColor: "conic-gradient(from 0deg, #fde68a, #d97706, #fffbeb, #b45309, #fde68a)",
        iconClass: "text-amber-300",
        sweep: true,
        pulse: true,
        halo: true,
      };
  }
}

export function VipBadge({
  level,
  size = "sm",
  showTitle = false,
  customTitle,
  className = "",
}: {
  level: number;
  size?: VipBadgeSize;
  showTitle?: boolean;
  customTitle?: string;
  className?: string;
}) {
  const clamped = Math.max(1, Math.min(10, Math.floor(level || 1)));
  const tier = getVipTierByLevel(clamped);
  const visuals = getTierVisuals(clamped);
  const sizing = SIZE_CLASSES[size];
  const Icon = visuals.Icon;
  const label = customTitle ?? tier.name;

  if (visuals.halo && visuals.ringColor) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center p-[1.5px] ${
          size === "lg" ? "rounded-[18px]" : "rounded-full"
        } ${className}`}
      >
        <span
          aria-hidden="true"
          className="animate-halo-spin pointer-events-none absolute inset-0 rounded-[inherit] opacity-90"
          style={{ background: visuals.ringColor }}
        />
        <span
          className={`relative z-10 inline-flex items-center select-none ${sizing.wrap} ${visuals.containerClass}`}
          title={`V${clamped} · ${label}`}
        >
          <Icon className={`${sizing.icon} shrink-0 ${visuals.iconClass}`} />
          <span className={sizing.code}>V{clamped}</span>
          {showTitle && <span className={`${sizing.title} whitespace-nowrap`}>{label}</span>}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center select-none ${sizing.wrap} ${visuals.containerClass} ${className}`}
      title={`V${clamped} · ${label}`}
    >
      <Icon className={`${sizing.icon} shrink-0 ${visuals.iconClass}`} />
      <span className={sizing.code}>V{clamped}</span>
      {showTitle && <span className={`${sizing.title} whitespace-nowrap`}>{label}</span>}
    </span>
  );
}
