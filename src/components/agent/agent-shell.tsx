"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowUpRight,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShoppingCart,
  Store,
  Sun,
  Tags,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { VipBadge } from "@/components/vip-badge";

interface AgentNavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  superOnly: boolean;
}

const AGENT_NAV: AgentNavItem[] = [
  { href: "/agent", label: "运营总览", icon: LayoutDashboard, superOnly: false },
  { href: "/agent/pricing", label: "代理定价", icon: Tags, superOnly: false },
  { href: "/agent/sub-agents", label: "子代理管理", icon: Users, superOnly: true },
  { href: "/agent/orders", label: "业绩订单", icon: ShoppingCart, superOnly: false },
  { href: "/agent/branding", label: "独立店面", icon: Store, superOnly: false },
  { href: "/agent/withdrawals", label: "佣金提现", icon: Wallet, superOnly: false },
];

const emptySubscribe = () => () => {};

export function AgentShell({
  role,
  email,
  nickname,
  affCode,
  vipLevel,
  vipTitle,
  siteName,
  logoUrl = "/logo.jpg",
  children,
}: {
  role: "AGENT" | "SUPER_AGENT";
  email: string;
  nickname: string | null;
  affCode: string;
  vipLevel: number;
  vipTitle: string;
  siteName: string;
  logoUrl?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const visibleNav = AGENT_NAV.filter((n) => !n.superOnly || role === "SUPER_AGENT");
  const currentItem = visibleNav.find((n) => n.href === pathname) ?? visibleNav[0];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#09090b] dark:bg-[#06070b] dark:text-zinc-100">
      <div className="mx-auto flex min-h-screen max-w-[1400px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-black/[0.07] bg-white px-4 py-6 lg:flex dark:border-white/[0.08] dark:bg-[#0a0c12]">
          <div className="flex items-center gap-3 px-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl || "/logo.jpg"}
              alt={siteName}
              className="h-9 w-9 rounded-full object-cover object-top ring-2 ring-amber-400/50"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight">{siteName}</p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                {role === "SUPER_AGENT" ? "SUPER AGENT DESK" : "PARTNER AGENT DESK"}
              </p>
            </div>
          </div>

          {/* Identity & Animated VIP Badge Card */}
          <div className="mt-5 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#09090b] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#09090b]">
                <Crown className="h-2.5 w-2.5 text-amber-300 dark:text-amber-600" />
                {role === "SUPER_AGENT" ? "超级代理商" : "合作代理商"}
              </span>
              <VipBadge level={vipLevel} size="xs" showTitle customTitle={vipTitle} />
            </div>
            <p className="mt-2.5 truncate text-xs font-bold">{nickname || email.split("@")[0]}</p>
            <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{email}</p>
            <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
              专属邀请码: <span className="font-bold text-[#09090b] dark:text-zinc-200">{affCode}</span>
            </p>
          </div>

          <nav className="mt-6 flex-1 space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#09090b] text-white shadow-sm dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-600 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 space-y-2 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
            <Link
              href="/"
              className="flex items-center justify-between rounded-xl border border-black/[0.08] bg-[#faf9f6] px-3 py-2 text-xs font-semibold transition-colors hover:border-black/25 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <span>前往采购商城</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
            </Link>
            <div className="flex items-center gap-2">
              {mounted && (
                <button
                  type="button"
                  onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] py-2 text-xs font-medium text-zinc-600 hover:bg-black/[0.04] cursor-pointer dark:border-white/10 dark:text-zinc-300"
                >
                  {resolvedTheme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {resolvedTheme === "dark" ? "浅色" : "深色"}
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] py-2 text-xs font-medium text-zinc-600 hover:border-red-500/30 hover:text-red-600 cursor-pointer dark:border-white/10 dark:text-zinc-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                退出
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Mobile / Tablet Header */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-black/[0.07] bg-white/90 px-4 py-3 backdrop-blur-xl lg:px-8 dark:border-white/[0.08] dark:bg-[#0a0c12]/90">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/[0.09] lg:hidden cursor-pointer dark:border-white/10"
                aria-label="Toggle Menu"
              >
                {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-400">
                  {role === "SUPER_AGENT" ? "超级代理工作台" : "合作代理工作台"}
                </p>
                <h2 className="truncate text-sm font-extrabold tracking-tight">
                  {currentItem?.label || "代理中心"}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <VipBadge level={vipLevel} size="sm" showTitle customTitle={vipTitle} />
              <Link
                href="/"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-[#faf9f6] px-3 py-1.5 text-xs font-semibold hover:border-black/25 dark:border-white/10 dark:bg-white/[0.05]"
              >
                自购下单
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          {/* Mobile Drawer */}
          {mobileOpen && (
            <div className="border-b border-black/[0.07] bg-white p-3 lg:hidden dark:border-white/[0.08] dark:bg-[#0a0c12]">
              <div className="grid grid-cols-2 gap-1.5">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${
                        active
                          ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                          : "bg-[#faf9f6] text-zinc-700 dark:bg-white/[0.04] dark:text-zinc-300"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
              <div className="mt-2.5 flex items-center gap-2 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-black/[0.08] py-2 text-center text-xs font-semibold dark:border-white/10"
                >
                  前往自购
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 rounded-xl border border-red-500/25 py-2 text-xs font-semibold text-red-600 cursor-pointer"
                >
                  退出登录
                </button>
              </div>
            </div>
          )}

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
