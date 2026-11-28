"use client";

import * as React from "react";
import { usePathname } from "@/i18n/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

const STANDALONE_AUTH_PATHS = new Set(["/login", "/register", "/forgot-password"]);

export function StorefrontChrome({
  siteName,
  siteNameEn,
  siteTitle,
  logoUrl,
  disclaimer,
  user,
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
    role: "USER" | "STAFF" | "ADMIN";
  } | null;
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
      <main className="flex-1">{children}</main>
      <Footer siteName={siteTitle} logoUrl={logoUrl} disclaimer={disclaimer} />
    </>
  );
}
