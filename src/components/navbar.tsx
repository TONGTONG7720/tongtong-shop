"use client";

import * as React from "react";
import NextLink from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import {
  Sun,
  Moon,
  Globe,
  Menu,
  X,
  ShieldCheck,
  User as UserIcon,
  LogOut,
  Sparkles,
  Home,
  Search,
  Megaphone,
  HelpCircle,
  MessageSquare,
  MonitorSmartphone,
  Briefcase,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";

export interface NavUser {
  id: string;
  email: string;
  nickname: string | null;
  role: "USER" | "AGENT" | "SUPER_AGENT" | "STAFF" | "ADMIN";
  vipLevel?: number;
}

export function Navbar({
  siteName,
  siteNameEn,
  logoUrl,
  user,
}: {
  siteName: string;
  siteNameEn: string;
  logoUrl: string;
  user: NavUser | null;
}) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [hoveredHref, setHoveredHref] = React.useState<string | null>(null);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const displayName = locale === "en" ? siteNameEn : siteName;
  const resolvedLogo = logoUrl || "/logo.jpg";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  function toggleLocale() {
    const nextLocale = locale === "zh" ? "en" : "zh";
    router.replace(pathname, { locale: nextLocale });
  }

  const navLinks = [
    { href: "/", label: t("home"), icon: Home },
    { href: "/remote-setup", label: t("remoteSetup"), icon: MonitorSmartphone },
    { href: "/query", label: t("query"), icon: Search },
    { href: "/announcements", label: t("announcements"), icon: Megaphone },
    { href: "/faq", label: t("faq"), icon: HelpCircle },
    { href: "/tickets/new", label: t("tickets"), icon: MessageSquare },
  ];

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 transition-all duration-300">
      <div
        className={`relative mx-auto flex h-16 max-w-6xl items-center justify-between rounded-[22px] border px-3.5 sm:px-5 transition-all duration-300 backdrop-blur-2xl ${
          scrolled
            ? "border-black/12 bg-white/90 shadow-[0_18px_45px_-20px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] dark:border-white/15 dark:bg-[#0a0c13]/92 dark:shadow-[0_22px_55px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)]"
            : "border-black/8 bg-white/82 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-white/10 dark:bg-[#0a0c13]/80 dark:shadow-[0_14px_38px_-18px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]"
        }`}
      >
        {/* Subtle luminous bottom rim */}
        <div
          className="pointer-events-none absolute inset-x-10 bottom-0 h-px opacity-75"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(217,119,87,0.45), rgba(16,163,127,0.45), transparent)",
          }}
        />

        {/* Brand Identity: Glowing Portrait Medallion + Animated Shimmer Name */}
        <Link href="/" className="group flex items-center gap-3 shrink-0">
          <div className="relative h-10 w-10 shrink-0">
            {/* Rotating subtle luminous halo */}
            <span
              className="animate-halo-spin pointer-events-none absolute -inset-[2px] rounded-full opacity-85 blur-[0.5px]"
              style={{
                background:
                  "conic-gradient(from 0deg, #D97757, #f5c396, #10A37F, #38BDF8, #D97757)",
              }}
            />
            <span className="relative block h-full w-full overflow-hidden rounded-full border-2 border-white dark:border-[#0b0d14] bg-[var(--muted)] shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolvedLogo}
                alt={displayName}
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-110"
              />
            </span>
            {/* Verified live dot */}
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-white dark:bg-[#0b0d14]">
              <span className="h-2 w-2 rounded-full bg-[#10A37F]" />
            </span>
          </div>

          <div className="flex flex-col leading-none">
            <motion.span
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              className="brand-shine-text text-base font-bold tracking-tight sm:text-[17px] drop-shadow-[0_0_12px_rgba(217,119,87,0.18)]"
            >
              {displayName}
            </motion.span>
            <span className="mt-1 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
              <Sparkles className="h-2.5 w-2.5 text-[#D97757]" />
              CLAUDE · CODEX · VIP
            </span>
          </div>
        </Link>

        {/* Center Floating Magnetic Pill Dock */}
        <nav
          className="hidden items-center gap-0.5 rounded-full border border-black/[0.07] bg-black/[0.035] p-1 dark:border-white/[0.08] dark:bg-white/[0.04] lg:flex"
          onMouseLeave={() => setHoveredHref(null)}
        >
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const isHighlighted = hoveredHref ? hoveredHref === item.href : active;

            return (
              <Link
                key={item.href}
                href={item.href}
                onMouseEnter={() => setHoveredHref(item.href)}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-200 ${
                  active
                    ? "text-[var(--foreground)]"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {isHighlighted && (
                  <motion.span
                    layoutId="navMagneticPill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-full ${
                      active
                        ? "bg-white shadow-sm dark:bg-white/12"
                        : "bg-black/[0.05] dark:bg-white/[0.07]"
                    }`}
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 transition-colors ${
                    active ? "text-[#D97757]" : ""
                  }`}
                />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls Cluster */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 md:flex">
            {/* Unified Utility Capsule */}
            <div className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] p-0.5 dark:border-white/[0.09] dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={toggleLocale}
                title="Switch Language"
                className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-[var(--muted-foreground)] transition-colors hover:bg-white hover:text-[var(--foreground)] dark:hover:bg-white/10 cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5" />
                <span className="font-mono uppercase">{locale === "zh" ? "EN" : "中"}</span>
              </button>

              {mounted && (
                <button
                  type="button"
                  onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  title="Toggle Theme"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted-foreground)] transition-colors hover:bg-white hover:text-[var(--foreground)] dark:hover:bg-white/10 cursor-pointer"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-1.5">
                {(user.role === "ADMIN" || user.role === "STAFF") && (
                  <NextLink href={user.role === "STAFF" ? "/admin/orders" : "/admin"}>
                    <Button variant="secondary" size="sm" className="rounded-full">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {t("admin")}
                    </Button>
                  </NextLink>
                )}
                {(user.role === "AGENT" || user.role === "SUPER_AGENT") && (
                  <NextLink href="/agent">
                    <Button variant="secondary" size="sm" className="rounded-full gap-1.5">
                      <Briefcase className="h-3.5 w-3.5" />
                      <span>{locale === "en" ? "Agent Portal" : "代理工作台"}</span>
                      <VipBadge level={user.vipLevel ?? 1} size="xs" />
                    </Button>
                  </NextLink>
                )}
                <Link href="/user">
                  <Button variant="outline" size="sm" className="rounded-full">
                    <UserIcon className="h-3.5 w-3.5" />
                    <span className="max-w-[92px] truncate">{user.nickname || t("userCenter")}</span>
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  onClick={handleLogout}
                  title={t("logout")}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="rounded-full px-3.5">
                    {t("login")}
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm" className="rounded-full px-4">
                    {t("register")}
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile & Tablet (< lg) menu button */}
          <button
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] hover:bg-[var(--muted)] cursor-pointer"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer (< lg) */}
      {mobileOpen && (
        <div className="glass-panel mx-auto mt-2 max-w-6xl rounded-2xl border border-[var(--border)] p-4 space-y-3 lg:hidden">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-sm">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--muted)]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#D97757]" />
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 md:hidden">
            <Button variant="outline" size="sm" className="rounded-full" onClick={toggleLocale}>
              {locale === "zh" ? "English" : "中文"}
            </Button>
            {mounted && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                {resolvedTheme === "dark" ? "亮色" : "暗色"}
              </Button>
            )}
            {user ? (
              <>
                <Link href="/user" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="rounded-full">
                    {t("userCenter")}
                  </Button>
                </Link>
                {(user.role === "ADMIN" || user.role === "STAFF") && (
                  <NextLink href={user.role === "STAFF" ? "/admin/orders" : "/admin"} onClick={() => setMobileOpen(false)}>
                    <Button size="sm" variant="secondary" className="rounded-full">
                      {t("admin")}
                    </Button>
                  </NextLink>
                )}
                {(user.role === "AGENT" || user.role === "SUPER_AGENT") && (
                  <NextLink href="/agent" onClick={() => setMobileOpen(false)}>
                    <Button size="sm" variant="secondary" className="rounded-full gap-1.5">
                      <span>{locale === "en" ? "Agent Portal" : "代理工作台"}</span>
                      <VipBadge level={user.vipLevel ?? 1} size="xs" />
                    </Button>
                  </NextLink>
                )}
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" variant="outline" className="rounded-full">
                    {t("login")}
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="rounded-full">
                    {t("register")}
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
