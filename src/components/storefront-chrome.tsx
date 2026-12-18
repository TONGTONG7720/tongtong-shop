"use client";

import * as React from "react";
import { usePathname } from "@/i18n/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { VipBadge } from "@/components/vip-badge";
import { Store } from "lucide-react";

const STANDALONE_AUTH_PATHS = new Set(["/login", "/register", "/forgot-password"]);

export interface WhiteLabelBannerInfo {
  shopName: string;
  announcement: string;
  agentVipLevel: number;
  agentRole: "AGENT" | "SUPER_AGENT";
  wechatId?: string;
}

export function StorefrontChrome({
  siteName,
  siteNameEn,
  siteTitle,
  logoUrl,
  disclaimer,
  user,
  whiteLabelBanner = null,
  children,
}: {
  siteName: string;
  siteNameEn: string;
  siteTitle: string;
  logoUrl: string;
  disclaimer: string;
  user: {
    id: string;
    email: string;
    nickname: string | null;
    role: "USER" | "AGENT" | "SUPER_AGENT" | "STAFF" | "ADMIN";
    vipLevel?: number;
  } | null;
  whiteLabelBanner?: WhiteLabelBannerInfo | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isStandaloneAuth = STANDALONE_AUTH_PATHS.has(pathname);

  if (isStandaloneAuth) {
    return <main className="min-h-screen w-full">{children}</main>;
  }

  return (
    <>
      {/* Subtle full-page architectural ambience */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="bg-tech-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_75%_55%_at_50%_0%,#000_40%,transparent_100%)]" />
        <div
          className="animate-aurora absolute -top-40 left-[12%] h-[420px] w-[520px] rounded-full blur-[120px]"
          style={{
            background: "radial-gradient(circle, rgba(217,119,87,0.22), transparent 68%)",
          }}
        />
        <div
          className="animate-aurora absolute -top-24 right-[8%] h-[380px] w-[480px] rounded-full blur-[120px]"
          style={{
            background: "radial-gradient(circle, rgba(16,163,127,0.18), transparent 68%)",
            animationDelay: "3.5s",
          }}
        />
      </div>

      <Navbar
        siteName={siteName}
        siteNameEn={siteNameEn}
        logoUrl={logoUrl}
        user={user}
      />
      {whiteLabelBanner && (
        <div className="mx-auto mt-2.5 w-full max-w-6xl px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/[0.08] bg-white/85 px-4 py-2 text-xs shadow-xs backdrop-blur-xl dark:border-white/10 dark:bg-[#10121a]/85">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 font-bold text-[#09090b] dark:text-white">
                <Store className="h-3.5 w-3.5 text-[#D97757]" />
                {whiteLabelBanner.shopName}
              </span>
              <VipBadge
                level={whiteLabelBanner.agentVipLevel}
                size="xs"
                showTitle
              />
              {whiteLabelBanner.announcement && (
                <span className="truncate text-zinc-600 dark:text-zinc-300">
                  {whiteLabelBanner.announcement}
                </span>
              )}
            </div>
            {whiteLabelBanner.wechatId && (
              <span className="font-mono text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                专属客服微信: {whiteLabelBanner.wechatId}
              </span>
            )}
          </div>
        </div>
      )}
      <main className="flex-1">{children}</main>
      <Footer siteName={siteTitle} logoUrl={logoUrl} disclaimer={disclaimer} />
    </>
  );
}
