import { redirect } from "next/navigation";
import { getVipTierByLevel } from "@/lib/vip-tiers";
import { getCurrentUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { AgentShell } from "@/components/agent/agent-shell";

export const dynamic = "force-dynamic";

export default async function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, site, agentSystem] = await Promise.all([
    getCurrentUser(),
    getSetting("site"),
    getSetting("agentSystem"),
  ]);

  if (!user) {
    redirect("/login");
  }
  if (user.role !== "AGENT" && user.role !== "SUPER_AGENT") {
    redirect("/");
  }

  const tier = getVipTierByLevel(user.vipLevel, agentSystem.vipTiers);

  return (
    <AgentShell
      role={user.role}
      email={user.email}
      nickname={user.nickname}
      affCode={user.affCode}
      vipLevel={tier.level}
      vipTitle={tier.name}
      siteName={site.name}
      logoUrl={site.logoUrl}
    >
      {children}
    </AgentShell>
  );
}
