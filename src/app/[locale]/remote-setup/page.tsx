import { cookies } from "next/headers";
import { AFF_COOKIE_NAME, getCurrentUser } from "@/server/auth";
import { resolveStorefrontContext } from "@/server/agent-pricing";
import { getSetting } from "@/server/settings";
import { RemoteSetupClient } from "@/components/remote-setup-client";

export const dynamic = "force-dynamic";

export default async function RemoteSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNo?: string }>;
}) {
  const cookieStore = await cookies();
  const affCookieCode = cookieStore.get(AFF_COOKIE_NAME)?.value;

  const [{ orderNo }, settings, user] = await Promise.all([
    searchParams,
    getSetting("remoteSetup"),
    getCurrentUser(),
  ]);

  const storefrontCtx = await resolveStorefrontContext({ user, affCookieCode });
  const effectiveSettings =
    storefrontCtx.brand?.enabled
      ? {
          ...settings,
          wechatId: storefrontCtx.brand.wechatId || "请联系为您推广的代理导师获取联系方式",
          qrCodeUrl: storefrontCtx.brand.qrCodeUrl || "",
          serviceHours: storefrontCtx.brand.serviceHours || settings.serviceHours,
        }
      : settings;

  return <RemoteSetupClient settings={effectiveSettings} orderNo={orderNo} />;
}
