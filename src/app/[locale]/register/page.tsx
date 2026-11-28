import { getSetting } from "@/server/settings";
import { AuthExperience } from "@/components/auth-experience";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [site, security] = await Promise.all([
    getSetting("site"),
    getSetting("security"),
  ]);

  return (
    <AuthExperience
      initialMode="register"
      siteName={locale === "en" ? site.nameEn : site.name}
      logoUrl={site.logoUrl || "/logo.jpg"}
      captchaEnabled={security.captchaEnabled}
      turnstileEnabled={security.turnstileEnabled && Boolean(security.turnstileSiteKey)}
      turnstileSiteKey={security.turnstileEnabled ? security.turnstileSiteKey : ""}
    />
  );
}
