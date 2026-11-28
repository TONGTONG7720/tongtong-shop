import { getSetting } from "@/server/settings";
import { RemoteSetupClient } from "@/components/remote-setup-client";

export const dynamic = "force-dynamic";

export default async function RemoteSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNo?: string }>;
}) {
  const [{ orderNo }, settings] = await Promise.all([
    searchParams,
    getSetting("remoteSetup"),
  ]);

  return <RemoteSetupClient settings={settings} orderNo={orderNo} />;
}
