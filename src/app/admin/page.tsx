import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { DashboardClient } from "@/components/admin/dashboard-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "STAFF") redirect("/admin/orders");
  if (user.role !== "ADMIN") redirect("/");

  return <DashboardClient />;
}
