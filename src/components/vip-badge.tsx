"use client";

import * as React from "react";
import { Award, Crown, Flame, Gem, Orbit, Shield, Sparkles, Star } from "lucide-react";
import { getVipTierByLevel } from "@/lib/vip-tiers";

export type VipBadgeSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<
  VipBadgeSize,
  { wrap: string; radius: string; icon: string; code: string; title: string }
> = {
  xs: {
    wrap: "gap-1 px-2 py-0.5 text-[10px]",
    radius: "rounded-full",
    icon: "h-2.5 w-2.5",
    code: "font-mono font-extrabold tracking-tight",
    title: "font-semibold",
  },
  sm: {
    wrap: "gap-1.5 px-2.5 py-1 text-[11px]",
    radius: "rounded-full",
    icon: "h-3 w-3",
    code: "font-mono font-extrabold tracking-tight",
    title: "font-semibold",
  },
  md: {
    wrap: "gap-1.5 px-3.5 py-1.5 text-xs",
    radius: "rounded-full",
    icon: "h-3.5 w-3.5",
    code: "font-mono font-black tracking-wide",
    title: "font-bold",
  },
  lg: {
    wrap: "gap-2 px-4 py-2 text-sm",
    radius: "rounded-2xl",
    icon: "h-4 w-4",
    code: "font-mono font-black tracking-wide",
    title: "font-bold",
  },
};

interface TierVisualConfig {
  Icon: typeof Shield;
  bodyClass: string;
  bodyStyle?: React.CSSProperties;
  iconClass: string;
  textClass?: string;
  beamGradient?: string;
  beamPad?: string;
  spinDur?: string;
  glowVars?: Record<string, string>;
  sparkles?: "silver" | "nebula" | "diamond" | "gold";
  crestMark?: boolean;
}

function getTierVisuals(level: number): TierVisualConfig {
  const clamped = Math.max(1, Math.min(10, Math.floor(level || 1)));
  switch (clamped) {
    case 1: // 新星代理 — 素雅冷银
      return {
        Icon: Shield,
        bodyClass:
          "border border-slate-300/85 bg-gradient-to-b from-slate-50 to-slate-200/90 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-slate-500/40 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:shadow-none",
        iconClass: "text-slate-500 dark:text-slate-300",
      };
    case 2: // 青铜代理 — 锻造古铜金属质感
      return {
        Icon: Award,
        bodyClass:
          "border border-[#c5824d]/75 bg-gradient-to-r from-[#f8e6d4] via-[#e2a978] to-[#cb8954] text-[#431f09] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_8px_-3px_rgba(180,100,40,0.35)] dark:border-[#d99b66]/55 dark:from-[#4b2711] dark:via-[#6e3a19] dark:to-[#4a240e] dark:text-[#fde0c2]",
        iconClass: "text-[#8c4110] dark:text-[#f5b982]",
      };
    case 3: // 白银代理 — 拉丝亮银 + 慢速扫光
      return {
        Icon: Star,
        bodyClass:
          "vip-sweep-slow border border-slate-300 bg-gradient-to-r from-white via-[#dde6f0] to-[#c1cfde] text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_10px_-3px_rgba(100,116,139,0.32)] dark:border-slate-400/50 dark:from-slate-700 dark:via-slate-600 dark:to-slate-700 dark:text-slate-50",
        iconClass: "text-slate-600 fill-slate-300/60 dark:text-slate-100 dark:fill-slate-200/30",
      };
    case 4: // 翡翠代理 — 帝王翡翠玉 + 玉润泛光
      return {
        Icon: Gem,
        bodyClass:
          "vip-sweep-mid border border-emerald-300/75 bg-gradient-to-r from-[#064e3b] via-[#059669] to-[#10b981] text-white shadow-[inset_0_1px_0_rgba(209,250,229,0.45),0_4px_14px_-3px_rgba(16,185,129,0.45)]",
        iconClass: "text-emerald-200",
      };
    case 5: // 极光代理 — 北极光流动幻彩 + 中速扫光
      return {
        Icon: Sparkles,
        bodyClass:
          "vip-sweep-mid vip-gradient-flow border border-cyan-300/75 bg-gradient-to-r from-[#0369a1] via-[#10b981] to-[#6366f1] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]",
        iconClass: "text-cyan-100",
        glowVars: {
          "--vip-glow-a": "rgba(34, 211, 238, 0.35)",
          "--vip-glow-b": "rgba(16, 185, 129, 0.28)",
        },
      };
    case 6: // 紫晶代理 — 皇家紫水晶 + 呼吸紫霞
      return {
        Icon: Gem,
        bodyClass:
          "vip-sweep-mid vip-gradient-flow border border-fuchsia-300/75 bg-gradient-to-r from-[#3b0764] via-[#7c3aed] to-[#d946ef] text-white shadow-[inset_0_1px_0_rgba(250,232,255,0.5)]",
        iconClass: "text-fuchsia-200",
        glowVars: {
          "--vip-glow-a": "rgba(192, 132, 252, 0.45)",
          "--vip-glow-b": "rgba(217, 70, 239, 0.32)",
        },
      };
    case 7: // 烈焰代理 — 熔岩烈焰 + 1.5px 贴边流光环
      return {
        Icon: Flame,
        bodyClass:
          "vip-sweep-fast vip-gradient-flow bg-gradient-to-r from-[#450a0a] via-[#b91c1c] to-[#ea580c] text-white shadow-[inset_0_1px_0_rgba(254,215,170,0.4)]",
        iconClass: "text-amber-300 fill-amber-400/50",
        beamPad: "p-[1.5px]",
        spinDur: "4.6s",
        beamGradient:
          "conic-gradient(from 0deg, transparent 0deg, #ef4444 45deg, #fbbf24 90deg, transparent 150deg, transparent 220deg, #f97316 280deg, transparent 360deg)",
        glowVars: {
          "--vip-glow-a": "rgba(249, 115, 22, 0.5)",
          "--vip-glow-b": "rgba(239, 68, 68, 0.36)",
        },
      };
    case 8: // 星云代理 — 深空星云紫蓝渐变 + 双彗星绕边流光 + 星尘闪烁
      return {
        Icon: Orbit,
        bodyClass:
          "vip-sweep-fast vip-gradient-flow bg-gradient-to-r from-[#090826] via-[#312e81] via-[#7e22ce] to-[#0c4a6e] text-white shadow-[inset_0_1px_0_rgba(165,243,252,0.38)]",
        iconClass: "text-cyan-300",
        beamPad: "p-[1.5px]",
        spinDur: "3.8s",
        beamGradient:
          "conic-gradient(from 0deg, transparent 0deg, #38bdf8 35deg, #e879f9 75deg, transparent 130deg, transparent 180deg, #818cf8 220deg, #22d3ee 260deg, transparent 320deg)",
        glowVars: {
          "--vip-glow-a": "rgba(56, 189, 248, 0.5)",
          "--vip-glow-b": "rgba(192, 132, 252, 0.44)",
        },
        sparkles: "nebula",
      };
    case 9: // 钻石代理 — 深邃冰钻底纹 + 2px 棱镜彩虹流光环 + 冰晶渐变字 + 钻石星芒
      return {
        Icon: Gem,
        bodyClass:
          "vip-sweep-fast vip-gradient-flow bg-gradient-to-r from-[#06182c] via-[#0f4c75] via-[#1d4ed8] to-[#1e1b4b] text-sky-50 shadow-[inset_0_1px_1px_rgba(224,242,254,0.55)]",
        iconClass: "vip-icon-pulse text-cyan-200 fill-sky-300/35",
        textClass: "vip-text-diamond",
        beamPad: "p-[2px]",
        spinDur: "3.1s",
        beamGradient:
          "conic-gradient(from 0deg, #e0f2fe 0deg, #38bdf8 55deg, #818cf8 115deg, #f0abfc 175deg, #e0f2fe 235deg, #22d3ee 300deg, #e0f2fe 360deg)",
        glowVars: {
          "--vip-glow-a": "rgba(125, 211, 252, 0.6)",
          "--vip-glow-b": "rgba(99, 102, 241, 0.46)",
        },
        sparkles: "diamond",
      };
    default: // V10 黑金至尊 — 曜石黑漆底纹 + 2px 24K液态赤金双彗星流光 + 金曜渐变字 + 皇冠星芒
      return {
        Icon: Crown,
        bodyClass:
          "vip-sweep-fast vip-gradient-flow text-amber-200 shadow-[inset_0_1px_1px_rgba(254,240,138,0.45)]",
        bodyStyle: {
          backgroundImage:
            "linear-gradient(115deg, #050507 0%, #1c1306 28%, #3a2709 50%, #140e05 74%, #050507 100%)",
        },
        iconClass: "vip-icon-pulse text-amber-300 fill-amber-400/35",
        textClass: "vip-text-gold",
        beamPad: "p-[2px]",
        spinDur: "2.6s",
        beamGradient:
          "conic-gradient(from 0deg, #451a03 0deg, #f59e0b 40deg, #fef9c3 85deg, #fbbf24 125deg, #451a03 175deg, #292524 200deg, #d97706 245deg, #ffffff 285deg, #f59e0b 325deg, #451a03 360deg)",
        glowVars: {
          "--vip-glow-a": "rgba(251, 191, 36, 0.68)",
          "--vip-glow-b": "rgba(245, 158, 11, 0.5)",
        },
        sparkles: "gold",
        crestMark: true,
      };
  }
}

function BadgeSparkles({ variant }: { variant: "silver" | "nebula" | "diamond" | "gold" }) {
  const dotColor =
    variant === "gold"
      ? "bg-amber-200"
      : variant === "diamond"
        ? "bg-cyan-100"
        : variant === "nebula"
          ? "bg-sky-200"
          : "bg-white";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <span className={`vip-twinkle absolute right-2 top-1 h-1 w-1 rounded-full ${dotColor}`} />
      <span className={`vip-twinkle-delay absolute left-1/3 bottom-1 h-1 w-1 rounded-full ${dotColor}`} />
      {(variant === "diamond" || variant === "gold") && (
        <span className={`vip-twinkle absolute left-[64%] top-1.5 h-[3px] w-[3px] rounded-full ${dotColor}`} />
      )}
    </span>
  );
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
  const showCrest = visuals.crestMark && (size === "md" || size === "lg");

  const innerContent = (
    <>
      {visuals.sparkles && <BadgeSparkles variant={visuals.sparkles} />}
      <Icon className={`relative z-10 ${sizing.icon} shrink-0 ${visuals.iconClass}`} />
      <span className={`relative z-10 ${sizing.code} ${visuals.textClass ?? ""}`}>
        V{clamped}
      </span>
      {showTitle && (
        <span className={`relative z-10 ${sizing.title} whitespace-nowrap ${visuals.textClass ?? ""}`}>
          {label}
        </span>
      )}
      {showCrest && (
        <span className="relative z-10 ml-0.5 text-[10px] leading-none text-amber-300/90" aria-hidden="true">
          ✦
        </span>
      )}
    </>
  );

  // Tiers 7-10: tightly clipped rotating border beam inside overflow-hidden frame + outer breathing aura
  if (visuals.beamGradient && visuals.beamPad) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center ${sizing.radius} ${
          visuals.glowVars ? "vip-aura-breath" : ""
        } ${className}`}
        style={visuals.glowVars as React.CSSProperties}
        title={`V${clamped} · ${label}`}
      >
        <span
          className={`relative inline-flex items-center overflow-hidden rounded-[inherit] ${visuals.beamPad}`}
        >
          <span
            aria-hidden="true"
            className="vip-border-beam"
            style={
              {
                background: visuals.beamGradient,
                "--vip-spin-dur": visuals.spinDur ?? "4s",
              } as React.CSSProperties
            }
          />
          <span
            className={`relative z-10 inline-flex items-center select-none rounded-[inherit] ${sizing.wrap} ${visuals.bodyClass}`}
            style={visuals.bodyStyle}
          >
            {innerContent}
          </span>
        </span>
      </span>
    );
  }

  // Tiers 1-6: single clean capsule with optional outer breathing glow
  return (
    <span
      className={`relative inline-flex shrink-0 items-center select-none ${sizing.radius} ${sizing.wrap} ${
        visuals.glowVars ? "vip-aura-breath" : ""
      } ${visuals.bodyClass} ${className}`}
      style={{ ...(visuals.glowVars as React.CSSProperties), ...visuals.bodyStyle }}
      title={`V${clamped} · ${label}`}
    >
      {innerContent}
    </span>
  );
}
