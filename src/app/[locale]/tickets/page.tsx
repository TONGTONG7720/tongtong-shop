import { redirect } from "next/navigation";

export default async function TicketsIndexRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(locale === "en" ? "/en/tickets/new" : "/tickets/new");
}
