import { prisma } from "@/lib/prisma";
import { FaqGuidesHub } from "@/components/faq-guides-hub";

export const dynamic = "force-dynamic";

export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const articles = await prisma.article.findMany({
    where: { published: true },
    orderBy: [{ type: "asc" }, { sort: "asc" }, { createdAt: "desc" }],
  });

  const faqs = articles
    .filter((a) => a.type === "FAQ")
    .map((f) => ({
      id: f.id,
      title: f.title,
      titleEn: f.titleEn,
      content: f.content,
      contentEn: f.contentEn,
    }));

  const tutorials = articles
    .filter((a) => a.type === "TUTORIAL")
    .map((t) => ({
      id: t.id,
      title: t.title,
      titleEn: t.titleEn,
      content: t.content,
      contentEn: t.contentEn,
    }));

  return (
    <div className="pb-12 pt-4">
      <FaqGuidesHub
        locale={locale}
        faqTitle={locale === "en" ? "FAQ & Setup Playbooks" : "常见问题与接入教程"}
        faqs={faqs}
        tutorials={tutorials}
        standalone
      />
    </div>
  );
}
