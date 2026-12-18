"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ChevronRight,
  Coins,
  Crown,
  FileText,
  FolderTree,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Network,
  Package,
  QrCode,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  TicketPercent,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly: boolean;
  badgeKey?: "orders" | "tickets" | "withdrawals" | "lowStock";
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "核心运营",
    items: [
      { href: "/admin", label: "数据看板", icon: LayoutDashboard, adminOnly: true },
      { href: "/admin/orders", label: "订单管理", icon: ShoppingCart, adminOnly: false, badgeKey: "orders" },
      { href: "/admin/tickets", label: "售后工单", icon: MessageSquare, adminOnly: false, badgeKey: "tickets" },
    ],
  },
  {
    title: "商品与库存",
    items: [
      { href: "/admin/categories", label: "分类管理", icon: FolderTree, adminOnly: true },
      { href: "/admin/products", label: "商品与规格", icon: Package, adminOnly: true },
      { href: "/admin/cards", label: "卡密库存", icon: KeyRound, adminOnly: true, badgeKey: "lowStock" },
      { href: "/admin/shared-accounts", label: "共享账号池", icon: Users, adminOnly: true },
      { href: "/admin/suppliers", label: "多店比价货源", icon: Network, adminOnly: true },
    ],
  },
  {
    title: "代理与营销",
    items: [
      { href: "/admin/agents", label: "代理与 VIP", icon: Crown, adminOnly: true },
      { href: "/admin/users", label: "用户与代理", icon: UserCog, adminOnly: true },
      { href: "/admin/commissions", label: "佣金记录", icon: Coins, adminOnly: true },
      { href: "/admin/withdrawals", label: "提现审核", icon: Wallet, adminOnly: true, badgeKey: "withdrawals" },
      { href: "/admin/coupons", label: "优惠券", icon: TicketPercent, adminOnly: true },
    ],
  },
  {
    title: "内容与配置",
    items: [
      { href: "/admin/announcements", label: "公告管理", icon: Megaphone, adminOnly: true },
      { href: "/admin/articles", label: "FAQ 与教程", icon: FileText, adminOnly: true },
      { href: "/admin/settings", label: "系统设置", icon: Settings, adminOnly: true },
      { href: "/admin/logs", label: "操作日志", icon: History, adminOnly: true },
    ],
  },
];

const emptySubscribe = () => () => {};

function findCurrentNav(pathname: string): { group: string; label: string } {
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (item.href === pathname) return { group: g.title, label: item.label };
    }
  }
  return { group: "运营控制台", label: "概览" };
}

export interface AdminBadges {
  orders?: number;
  tickets?: number;
  withdrawals?: number;
  lowStock?: number;
}

export function AdminShell({
  role,
  email,
  siteName = "瞳瞳 super shop",
  logoUrl = "/logo.jpg",
  badges = {},
  children,
}: {
  role: "STAFF" | "ADMIN";
  email: string;
  siteName?: string;
  logoUrl?: string;
  badges?: AdminBadges;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [menuFilter, setMenuFilter] = React.useState("");
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isDark = mounted ? resolvedTheme === "dark" : false;

  const filteredGroups = React.useMemo(() => {
    const q = menuFilter.trim().toLowerCase();
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        if (role !== "ADMIN" && item.adminOnly) return false;
        if (!q) return true;
        return item.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q);
      }),
    })).filter((g) => g.items.length > 0);
  }, [role, menuFilter]);

  const currentItem = findCurrentNav(pathname);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Medallion Header */}
      <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-4 dark:border-white/[0.08]">
        <Link href="/admin" className="flex min-w-0 items-center gap-3">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-black/15 bg-zinc-100 shadow-xs dark:border-white/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoUrl || "/logo.jpg"} alt={siteName} className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-tight text-[#09090b] dark:text-white">
              {siteName}
            </p>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
              {role === "ADMIN" ? "SUPER ADMIN" : "STAFF DESK"}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-black/5 md:hidden dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Quick Menu Search */}
      <div className="px-3.5 pt-3.5 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={menuFilter}
            onChange={(e) => setMenuFilter(e.target.value)}
            placeholder="快速定位功能模块..."
            className="h-9 w-full rounded-xl border border-black/[0.08] bg-[#f7f6f2] pl-8 pr-3 text-xs text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-100 dark:focus:border-white/30"
          />
        </div>
      </div>

      {/* Grouped Navigation Tree */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {filteredGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              const count = item.badgeKey ? badges[item.badgeKey] ?? 0 : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`relative flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "text-white dark:text-[#09090b]"
                      : "text-zinc-600 hover:bg-black/[0.045] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : "adminActiveNavPill"}
                      transition={{ type: "spring", stiffness: 440, damping: 34 }}
                      className="absolute inset-0 -z-0 rounded-xl bg-[#09090b] shadow-[0_10px_20px_-10px_rgba(9,9,11,0.5)] dark:bg-white"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count > 0 && (
                    <span
                      className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                        active
                          ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#09090b]"
                          : item.badgeKey === "lowStock"
                            ? "bg-red-500/12 text-red-600 dark:text-red-400"
                            : "bg-black/[0.07] text-[#09090b] dark:bg-white/12 dark:text-zinc-200"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Admin Session Footer */}
      <div className="border-t border-black/[0.06] p-3 dark:border-white/[0.08]">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.06] bg-[#f8f7f3] px-3 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#09090b] dark:text-white">
              {role === "ADMIN" ? "超级管理员" : "售后客服"}
            </p>
            <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="退出登录"
            aria-label="退出登录"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-zinc-600 transition-colors hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-red-500/15 dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen w-full bg-[#f7f6f2] text-[#09090b] dark:bg-[#07080d] dark:text-zinc-100">
      {/* Subtle architectural background grid */}
      <div className="bg-tech-grid pointer-events-none fixed inset-0 opacity-35 dark:opacity-20" />

      {/* Desktop Fixed Sidebar */}
      <aside className="relative z-20 hidden w-64 shrink-0 border-r border-black/[0.08] bg-white/95 backdrop-blur-xl md:sticky md:top-0 md:block md:h-screen dark:border-white/10 dark:bg-[#0d0f16]/95">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-black/10 bg-white shadow-2xl md:hidden dark:border-white/10 dark:bg-[#0d0f16]"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area + Sticky Command Bar */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-black/[0.07] bg-white/85 px-4 backdrop-blur-xl sm:px-7 dark:border-white/[0.08] dark:bg-[#0b0d14]/85">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-[#09090b] md:hidden dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="hidden text-zinc-400 sm:inline">{currentItem.group}</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-zinc-300 sm:inline dark:text-zinc-600" />
              <span className="font-bold text-[#09090b] dark:text-white">{currentItem.label}</span>
            </div>

            <span className="hidden items-center gap-1.5 rounded-full border border-black/[0.07] bg-[#f7f6f2] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 lg:inline-flex dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              WORKER ONLINE
            </span>
          </div>

          <div className="flex items-center gap-2">
            {role === "ADMIN" && (
              <Link
                href="/admin/settings?tab=remoteSetup"
                className="hidden items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#f7f6f2] px-3 py-1.5 text-xs font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white sm:inline-flex dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100 dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                <QrCode className="h-3.5 w-3.5" />
                配置远程二维码
              </Link>
            )}

            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-white px-3 py-1.5 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/25 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100 dark:hover:border-white/25"
            >
              <span>前台商店</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
            </Link>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label="Toggle admin theme"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-full border border-black/[0.09] bg-white text-zinc-600 transition-colors hover:border-black/25 hover:text-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-white"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export const AdminSidebar = AdminShell;
