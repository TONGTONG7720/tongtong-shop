import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getCurrentUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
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

  const [messages, user, site, security] = await Promise.all([
    getMessages(),
    getCurrentUser(),
    getSetting("site"),
    getSetting("security"),
  ]);

  const siteTitle = locale === "en" ? site.nameEn : site.name;
  const disclaimer = locale === "en" ? site.footerDisclaimerEn : site.footerDisclaimer;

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
          siteName={site.name}
          siteNameEn={site.nameEn}
          siteTitle={siteTitle}
          logoUrl={site.logoUrl}
          disclaimer={disclaimer}
          user={
            user
              ? {
                  id: user.id,
                  email: user.email,
                  nickname: user.nickname,
                  role: user.role,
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
