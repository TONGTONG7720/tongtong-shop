import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Link } from "@/i18n/navigation";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function TutorialDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const article = await prisma.article.findUnique({ where: { id } });
  if (!article || !article.published) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <Link href="/faq" className="text-xs text-[var(--primary)] hover:underline">
        ← 返回 FAQ 与教程
      </Link>
      <Card className="p-6 space-y-4">
        <Badge variant="green">{article.type}</Badge>
        <h1 className="text-2xl font-bold">
          {locale === "en" ? article.titleEn : article.title}
        </h1>
        <div className="text-sm text-[var(--muted-foreground)] whitespace-pre-wrap leading-relaxed">
          {locale === "en" ? article.contentEn : article.content}
        </div>
      </Card>
    </div>
  );
}
