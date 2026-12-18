"use client";

import * as React from "react";
import NextLink from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  Headphones,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MonitorSmartphone,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { VipBadge } from "@/components/vip-badge";

export interface UserSidebarProps {
  user: {
    nickname: string | null;
    email: string;
    role: "USER" | "AGENT" | "SUPER_AGENT" | "STAFF" | "ADMIN";
    vipLevel?: number;
    affCode: string;
    commissionBalance: string;
  };
  counts: {
    orders: number;
    activeSeats: number;
    openTickets: number;
  };
}

export function UserSidebar({ user, counts }: UserSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const navItems = [
    { href: "/user", label: "账号概览", icon: LayoutDashboard, badge: null },
    {
      href: "/user/orders",
      label: "我的订单",
      icon: ShoppingBag,
      badge: counts.orders > 0 ? String(counts.orders) : null,
    },
    {
      href: "/user/seats",
      label: "共享座位",
      icon: Users,
      badge: counts.activeSeats > 0 ? `${counts.activeSeats} 生效` : null,
    },
    {
      href: "/user/affiliate",
      label: "推广返佣",
      icon: Share2,
      badge: Number(user.commissionBalance) > 0 ? `¥${user.commissionBalance}` : "10%+",
    },
    {
      href: "/user/tickets",
      label: "我的工单",
      icon: MessageSquare,
      badge: counts.openTickets > 0 ? String(counts.openTickets) : null,
    },
    { href: "/user/settings", label: "账号设置", icon: Settings, badge: null },
  ];

  const isAgent = user.role === "AGENT" || user.role === "SUPER_AGENT";
  const roleBadge =
    user.role === "ADMIN"
      ? "SUPER ADMIN"
      : user.role === "STAFF"
        ? "客服专员"
        : user.role === "SUPER_AGENT"
          ? "超级代理"
          : user.role === "AGENT"
            ? "合作代理"
            : "VIP 会员";

  async function copyAffCode() {
    try {
      await navigator.clipboard.writeText(user.affCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      {/* Mobile Horizontal Quick Pill Nav */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-3.5 shadow-[0_12px_30px_-22px_rgba(9,9,11,0.16)] dark:border-white/10 dark:bg-[#10121a]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#09090b] font-mono text-sm font-bold text-white dark:bg-white dark:text-[#09090b]">
              {(user.nickname || user.email).slice(0, 1).toUpperCase()}
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#10121a]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-[#09090b] dark:text-white">
                  {user.nickname || user.email.split("@")[0]}
                </p>
                <span className="shrink-0 rounded-full border border-black/[0.08] bg-[#f4f2ec] px-2 py-0.5 text-[10px] font-bold text-[#09090b] dark:border-white/10 dark:bg-white/10 dark:text-zinc-200">
                  {roleBadge}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void copyAffCode()}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-black/[0.09] bg-[#faf9f6] px-2.5 py-1 font-mono text-[11px] font-bold text-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100"
          >
            {copiedCode ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {user.affCode}
          </button>
        </div>

        <nav className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/user" ? pathname === "/user" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-xs dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.08] bg-white text-zinc-600 hover:text-[#09090b] dark:border-white/10 dark:bg-[#10121a] dark:text-zinc-300"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Desktop Studio Sidebar */}
      <aside className="hidden w-64 shrink-0 md:block">
        <div className="sticky top-24 space-y-3">
          {/* Member Identity Card */}
          <div className="overflow-hidden rounded-[24px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_46px_-28px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] dark:border-white/10 dark:bg-[#10121a] dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)]">
            <div className="flex items-center gap-3 pb-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] font-mono text-base font-extrabold text-white shadow-[0_10px_22px_-10px_rgba(9,9,11,0.5)] dark:bg-white dark:text-[#09090b]">
                {(user.nickname || user.email).slice(0, 1).toUpperCase()}
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white dark:bg-[#10121a]">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-extrabold text-[#09090b] dark:text-white">
                    {user.nickname || user.email.split("@")[0]}
                  </p>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {user.email}
                </p>
              </div>
            </div>

            {/* Role + Quick Copy AffCode Strip */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-[#f4f2ec] px-2.5 py-1 text-[10px] font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.07] dark:text-zinc-200">
                  <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  {roleBadge}
                </span>
                {isAgent && <VipBadge level={user.vipLevel ?? 1} size="xs" />}
              </div>
              <button
                type="button"
                onClick={() => void copyAffCode()}
                title="点击复制专属邀请码"
                className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-[#faf9f6] px-2.5 py-1 font-mono text-[10px] font-bold text-zinc-700 transition-colors hover:border-[#09090b] hover:text-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 opacity-60" />
                    邀请码 {user.affCode}
                  </>
                )}
              </button>
            </div>

            {/* Vertical Navigation */}
            <nav className="mt-4 space-y-1">
              {isAgent && (
                <NextLink
                  href="/agent"
                  className="mb-2 flex items-center justify-between rounded-xl border border-amber-500/30 bg-gradient-to-r from-[#09090b] to-zinc-800 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:opacity-95 dark:border-amber-400/30"
                >
                  <span className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-amber-300" />
                    进入代理工作台
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
                </NextLink>
              )}
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/user" ? pathname === "/user" : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? "text-white dark:text-[#09090b]"
                        : "text-zinc-600 hover:bg-[#f4f2ec]/80 hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={prefersReducedMotion ? undefined : "userNavActivePill"}
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 -z-0 rounded-xl bg-[#09090b] shadow-[0_10px_20px_-10px_rgba(9,9,11,0.48)] dark:bg-white"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`relative z-10 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold leading-none ${
                          active
                            ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#09090b]"
                            : "bg-black/[0.05] text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Footer Logout */}
            <div className="mt-4 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-red-500/[0.07] hover:text-red-600 cursor-pointer dark:text-zinc-400 dark:hover:text-red-400"
              >
                <span className="flex items-center gap-2">
                  <LogOut className="h-3.5 w-3.5" />
                  {loggingOut ? "正在退出..." : "退出登录"}
                </span>
              </button>
            </div>
          </div>

          {/* Obsidian Concierge Mini Card */}
          <Link
            href="/remote-setup"
            className="group block overflow-hidden rounded-[22px] border border-black/15 bg-[#09090b] p-4 text-white shadow-[0_20px_44px_-22px_rgba(9,9,11,0.55)] transition-all duration-300 hover:-translate-y-0.5 dark:border-white/15"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-white">
                <Sparkles className="h-3 w-3 text-[#f5c396]" />
                免费权益
              </span>
              <MonitorSmartphone className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="mt-2.5 text-xs font-bold leading-snug text-white">
              不会配 Claude / Codex？
              <br />
              预约 1v1 免费远程搭环境
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-zinc-300 group-hover:text-white">
              <span className="inline-flex items-center gap-1">
                <Headphones className="h-3 w-3" />
                工程师 10 分钟帮装
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}
