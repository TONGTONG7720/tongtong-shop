"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  Megaphone,
  MonitorSmartphone,
  Pin,
  QrCode,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { Link } from "@/i18n/navigation";

export interface AnnouncementItem {
  id: string;
  title: string;
  titleEn: string;
  content: string;
  contentEn: string;
  pinned: boolean;
  createdAtLabel: string;
}

type FilterKey = "all" | "pinned" | "updates";

export function AnnouncementsHub({
  locale,
  items,
}: {
  locale: string;
  items: AnnouncementItem[];
}) {
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();

  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [search, setSearch] = React.useState("");
  const [copiedPromo, setCopiedPromo] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "pinned" && !item.pinned) return false;
      if (filter === "updates" && item.pinned) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.contentEn.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  async function handleCopyPromo() {
    try {
      await navigator.clipboard.writeText("WELCOME10");
      setCopiedPromo(true);
      setTimeout(() => setCopiedPromo(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12 space-y-8">
      {/* Editorial Header & Search */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
            <Megaphone className="h-3.5 w-3.5 text-[#09090b] dark:text-white" />
            <span className="font-mono uppercase tracking-[0.14em]">
              {isEn ? "Changelog & Notices" : "官方公告与上新动态"}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#09090b] sm:text-4xl dark:text-white">
            {isEn ? "Store Announcements" : "系统公告与最新动态"}
          </h1>
          <p className="max-w-2xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
            {isEn
              ? "Model upgrades, new product launches, holiday discounts, and infrastructure maintenance updates from 瞳瞳 super shop."
              : "第一时间同步 2026 前沿模型上新（GPT-6.2 Astra / Claude 5.5 / Gemini 4）、优惠福利与免费远程装机服务动态。"}
          </p>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEn ? "Search announcements..." : "搜索公告内容或优惠码..."}
              className="h-10 w-full rounded-full border border-black/[0.09] bg-white pl-10 pr-8 text-xs text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:text-[#09090b] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-full border border-black/[0.08] bg-white p-1 text-[11px] font-semibold dark:border-white/10 dark:bg-white/[0.04]">
            {(
              [
                { id: "all", label: isEn ? "All" : "全部" },
                { id: "pinned", label: isEn ? "Pinned" : "置顶" },
                { id: "updates", label: isEn ? "Releases" : "上新动态" },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 12-Col Feed + Sticky Status Sidebar */}
      <div className="grid gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left 8 Cols: Timeline Feed */}
        <div className="space-y-4 lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-black/15 bg-white/80 py-14 text-center space-y-2 dark:border-white/15 dark:bg-white/[0.02]">
              <p className="text-sm font-bold text-[#09090b] dark:text-white">
                {isEn ? "No announcements matched" : "未找到相关公告"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setSearch("");
                }}
                className="rounded-full bg-[#09090b] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer dark:bg-white dark:text-[#09090b]"
              >
                {isEn ? "Show all" : "查看全部公告"}
              </button>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const title = isEn && item.titleEn ? item.titleEn : item.title;
              const content = isEn && item.contentEn ? item.contentEn : item.content;
              const mentionsPromo = `${title} ${content}`.includes("WELCOME10");
              const mentionsRemote = `${title} ${content}`.includes("远程");

              return (
                <motion.article
                  key={item.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                  className={`relative overflow-hidden rounded-[24px] border p-6 transition-all duration-200 hover:-translate-y-0.5 ${
                    item.pinned
                      ? "border-black/15 bg-gradient-to-br from-white via-[#fbfaf7] to-[#f3efe8] shadow-[0_20px_50px_-28px_rgba(9,9,11,0.18)] dark:border-white/15 dark:from-[#141722] dark:via-[#0f1119] dark:to-[#0a0c12]"
                      : "border-black/[0.08] bg-white shadow-[0_12px_32px_-24px_rgba(9,9,11,0.14)] hover:border-black/18 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/20"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2">
                      {item.pinned ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#09090b] px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#09090b]">
                          <Pin className="h-3 w-3" />
                          {isEn ? "PINNED" : "置顶公告"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-[#f6f5f0] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                          RELEASE #{String(items.length - idx).padStart(2, "0")}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                      <Calendar className="h-3 w-3" />
                      {item.createdAtLabel}
                    </span>
                  </div>

                  <h2 className="text-lg font-extrabold tracking-tight text-[#09090b] dark:text-white">
                    {title}
                  </h2>

                  <p className="mt-2.5 text-xs leading-relaxed text-zinc-600 whitespace-pre-wrap sm:text-sm dark:text-zinc-300">
                    {content}
                  </p>

                  {/* Contextual Interactive Footer Action */}
                  {(mentionsPromo || mentionsRemote) && (
                    <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                      {mentionsPromo && (
                        <button
                          type="button"
                          onClick={handleCopyPromo}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-[#09090b]"
                        >
                          {copiedPromo ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                              {isEn ? "WELCOME10 Copied" : "已复制 WELCOME10"}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {isEn ? "Copy Code: WELCOME10" : "一键复制优惠码 WELCOME10"}
                            </>
                          )}
                        </button>
                      )}
                      {mentionsRemote && (
                        <Link
                          href="/remote-setup"
                          className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white dark:hover:text-[#09090b]"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          {isEn ? "Open Remote Setup QR" : "扫码预约免费远程搭环境"}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  )}
                </motion.article>
              );
            })
          )}
        </div>

        {/* Right 4 Cols: Sticky Live Status & Promo Vault Sidebar */}
        <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-24">
          {/* Live Store Service Status */}
          <div className="rounded-[24px] border border-black/[0.08] bg-white p-5 shadow-[0_14px_36px_-24px_rgba(9,9,11,0.14)] space-y-4 dark:border-white/10 dark:bg-[#10121a]">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
              <span className="text-xs font-extrabold text-[#09090b] dark:text-white">
                {isEn ? "Live Service Status" : "全站服务实时状态"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                ALL OPERATIONAL
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: isEn ? "Instant Card Delivery" : "卡密与官 Key 自动发卡", state: "0.8s 正常" },
                { label: isEn ? "New-API Live Minting" : "API 额度实时出码", state: "运行中" },
                { label: isEn ? "1-on-1 Remote Setup" : "1 对 1 免费远程装机", state: "09:00-24:00" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-black/[0.05] bg-[#faf9f6] px-3 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03]"
                >
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">{row.label}</span>
                  <span className="font-mono text-[11px] font-semibold text-[#09090b] dark:text-white">
                    {row.state}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Promo Code Vault Card */}
          <div className="rounded-[24px] border border-black/[0.08] bg-gradient-to-br from-white to-[#f3efe8] p-5 space-y-3.5 dark:border-white/10 dark:from-[#131620] dark:to-[#0c0e15]">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                <Tag className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-extrabold text-[#09090b] dark:text-white">
                {isEn ? "New Member Welcome Code" : "新客专属 9 折福利码"}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              {isEn
                ? "Applies 10% off orders ≥ ¥20 across Codex, Claude, Grok, Gemini, IP & API Keys."
                : "全场订单满 ¥20 可享 9 折优惠，适用 Codex / Claude / Grok / Gemini / 住宅 IP 与 API 官 Key。"}
            </p>
            <button
              type="button"
              onClick={handleCopyPromo}
              className="flex w-full items-center justify-between rounded-xl border border-black/10 bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-[#09090b] transition-all hover:border-[#09090b] cursor-pointer dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
            >
              <span>WELCOME10</span>
              <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold">
                {copiedPromo ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    点击复制
                  </>
                )}
              </span>
            </button>
          </div>

          {/* Dark Obsidian Remote Setup Card */}
          <Link
            href="/remote-setup"
            className="group block rounded-[24px] border border-black/15 bg-[#09090b] p-5 text-white shadow-[0_20px_44px_-22px_rgba(9,9,11,0.55)] transition-all hover:-translate-y-0.5 dark:border-white/15"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                <Sparkles className="h-3 w-3" />
                本店独家
              </span>
              <MonitorSmartphone className="h-4 w-4 text-zinc-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">
              {isEn ? "Free 1-on-1 Remote Setup" : "购会员免费 1 对 1 远程搭环境"}
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
              {isEn
                ? "Don't waste hours debugging CLI or proxies. Scan our QR and let our engineer set it up live."
                : "无需自己啃教程排报错，下单扫码加好友，工程师 10 分钟帮您装好测通。"}
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-white">
              {isEn ? "Scan Setup QR" : "去扫码预约安装"}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        </aside>
      </div>
    </div>
  );
}
