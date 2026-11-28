import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { AnnouncementsHub } from "@/components/announcements-hub";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const items = await prisma.announcement.findMany({
    where: { published: true },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });

  return (
    <AnnouncementsHub
      locale={locale}
      items={items.map((item) => ({
        id: item.id,
        title: item.title,
        titleEn: item.titleEn,
        content: item.content,
        contentEn: item.contentEn ?? "",
        pinned: item.pinned,
        createdAtLabel: formatDateTime(item.createdAt, locale),
      }))}
    />
  );
}
