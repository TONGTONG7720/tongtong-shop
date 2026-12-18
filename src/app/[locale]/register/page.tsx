import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { parseAgentConfig } from "@/lib/vip-tiers";
import { AGENT_INVITE_COOKIE_NAME } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { AuthExperience } from "@/components/auth-experience";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ agentInvite?: string }>;
}) {
  const [{ locale }, sp, cookieStore, site, security] = await Promise.all([
    params,
    searchParams,
    cookies(),
    getSetting("site"),
    getSetting("security"),
  ]);

  const rawInvite = (
    sp.agentInvite ||
    cookieStore.get(AGENT_INVITE_COOKIE_NAME)?.value ||
    ""
  )
    .trim()
    .toUpperCase();

  let agentInviteCode: string | undefined;
  let agentInviteMentor: string | undefined;

  if (rawInvite) {
    const mentor = await prisma.user.findFirst({
      where: { affCode: rawInvite, role: "SUPER_AGENT", status: "ACTIVE" },
      select: { nickname: true, affCode: true, agentConfig: true },
    });
    if (mentor) {
      agentInviteCode = mentor.affCode;
      const cfg = parseAgentConfig(mentor.agentConfig);
      agentInviteMentor = cfg.brand?.shopName || mentor.nickname || mentor.affCode;
    }
  }

  return (
    <AuthExperience
      initialMode="register"
      siteName={locale === "en" ? site.nameEn : site.name}
      logoUrl={site.logoUrl || "/logo.jpg"}
      captchaEnabled={security.captchaEnabled}
      turnstileEnabled={security.turnstileEnabled && Boolean(security.turnstileSiteKey)}
      turnstileSiteKey={security.turnstileEnabled ? security.turnstileSiteKey : ""}
      agentInviteCode={agentInviteCode}
      agentInviteMentor={agentInviteMentor}
    />
  );
}
