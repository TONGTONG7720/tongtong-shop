import { cookies } from "next/headers";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AFF_COOKIE_NAME, getCurrentUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { resolveStorefrontContext } from "@/server/agent-pricing";
import { SecurityGuard } from "@/components/security-guard";
import { StorefrontChrome } from "@/components/storefront-chrome";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const cookieStore = await cookies();
  const affCookieCode = cookieStore.get(AFF_COOKIE_NAME)?.value;

  const [messages, user, site, security] = await Promise.all([
    getMessages(),
    getCurrentUser(),
    getSetting("site"),
    getSetting("security"),
  ]);

  const storefrontCtx = await resolveStorefrontContext({ user, affCookieCode });
  const brand = storefrontCtx.brand?.enabled ? storefrontCtx.brand : null;

  const effectiveSiteName = brand?.shopName || site.name;
  const effectiveSiteNameEn = brand?.shopNameEn || brand?.shopName || site.nameEn;
  const siteTitle = locale === "en" ? effectiveSiteNameEn : effectiveSiteName;
  const baseDisclaimer = locale === "en" ? site.footerDisclaimerEn : site.footerDisclaimer;
  const disclaimer = brand?.footerNote || baseDisclaimer;

  const whiteLabelBanner =
    brand && storefrontCtx.displayAgent
      ? {
          shopName: locale === "en" ? effectiveSiteNameEn : effectiveSiteName,
          announcement: brand.announcement,
          agentVipLevel: storefrontCtx.displayAgent.vipLevel,
          agentRole: storefrontCtx.displayAgent.role as "AGENT" | "SUPER_AGENT",
          wechatId: brand.wechatId || undefined,
        }
      : null;

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <SecurityGuard enabled={security.antiDebugEnabled} />
      <div
        className="relative flex min-h-screen flex-col"
        style={
          {
            "--primary": site.primaryColor || "#D97757",
            "--accent": site.accentColor || "#10A37F",
          } as React.CSSProperties
        }
      >
        <StorefrontChrome
          siteName={effectiveSiteName}
          siteNameEn={effectiveSiteNameEn}
          siteTitle={siteTitle}
          logoUrl={site.logoUrl}
          disclaimer={disclaimer}
          whiteLabelBanner={whiteLabelBanner}
          user={
            user
              ? {
                  id: user.id,
                  email: user.email,
                  nickname: user.nickname,
                  role: user.role,
                  vipLevel: user.vipLevel,
                }
              : null
          }
        >
          {children}
        </StorefrontChrome>
      </div>
    </NextIntlClientProvider>
  );
}
