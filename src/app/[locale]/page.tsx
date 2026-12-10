import { getTranslations } from "next-intl/server";
import { Megaphone, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { computeEffectiveManualSkuStock, resolveSkuSource } from "@/lib/supplier-sources";
import { getSetting } from "@/server/settings";
import { Link } from "@/i18n/navigation";
import { HeroTerminal } from "@/components/hero-terminal";
import { StorefrontCatalog, type CatalogProduct } from "@/components/storefront-catalog";
import { RemoteSetupBanner } from "@/components/remote-setup-banner";
import { HomeBentoFaq } from "@/components/home-bento-faq";

export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [tHero, tHome] = await Promise.all([
    getTranslations("hero"),
    getTranslations("home"),
  ]);

  const [categories, products, announcements, faqs, tutorials, remoteSetup, pricing] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }] }),
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      include: {
        skus: {
          where: { status: "ACTIVE" },
          orderBy: [{ sort: "asc" }, { price: "asc" }],
          include: {
            _count: {
              select: { cardKeys: { where: { status: "AVAILABLE" } } },
            },
            supplierMaps: {
              where: { status: "ACTIVE", store: { status: "ACTIVE" } },
              select: { cachedStock: true },
            },
          },
        },
        sharedAccounts: {
          where: { status: "ACTIVE", expiresAt: { gt: new Date() } },
          include: {
            _count: {
              select: { seats: { where: { status: { in: ["PENDING", "ACTIVE"] } } } },
            },
          },
        },
      },
    }),
    prisma.announcement.findMany({
      where: { published: true, pinned: true },
      orderBy: { createdAt: "desc" },
      take: 2,
    }),
    prisma.article.findMany({
      where: { published: true, type: "FAQ" },
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      take: 12,
    }),
    prisma.article.findMany({
      where: { published: true, type: "TUTORIAL" },
      orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
      take: 3,
    }),
    getSetting("remoteSetup"),
    getSetting("pricing"),
  ]);

  const catalogProducts: CatalogProduct[] = products
    .filter((p) => p.skus.length > 0)
    .map((p) => {
      let displaySku = p.skus[0];
      let stockCount: number | null = null;
      if (p.deliveryType === "CARD") {
        stockCount = p.skus.reduce(
          (acc, s) =>
            acc +
            s._count.cardKeys +
            s.supplierMaps.reduce((sum, m) => sum + (m.cachedStock ?? 50), 0),
          0
        );
      } else if (p.deliveryType === "SHARED") {
        stockCount = p.sharedAccounts.reduce(
          (acc, a) => acc + Math.max(0, a.maxSeats - a._count.seats),
          0
        );
      } else if (p.deliveryType === "MANUAL" && pricing.autoSyncSkuStock) {
        const effectiveStocks = p.skus.map((s) =>
          computeEffectiveManualSkuStock(
            resolveSkuSource(p.supplierConfig, s.id),
            true
          )
        );
        const firstInStockIdx = effectiveStocks.findIndex((cnt) => cnt !== 0);
        if (firstInStockIdx >= 0) {
          displaySku = p.skus[firstInStockIdx];
        } else {
          stockCount = 0;
        }
      }
      return {
        id: p.id,
        categoryId: p.categoryId,
        slug: p.slug,
        name: p.name,
        nameEn: p.nameEn,
        description: p.description,
        descriptionEn: p.descriptionEn,
        brand: p.brand,
        deliveryType: p.deliveryType,
        minPrice: displaySku.price.toFixed(2),
        originalPrice: displaySku.originalPrice ? displaySku.originalPrice.toFixed(2) : null,
        skuCount: p.skus.length,
        stockCount,
      };
    });

  return (
    <div>
      <HeroTerminal
        badge={tHero("badge")}
        title={tHero("title")}
        subtitle={tHero("subtitle")}
        ctaBrowse={tHero("ctaBrowse")}
        ctaQuery={tHero("ctaQuery")}
        terminalTitle={tHero("terminalTitle")}
      />

      {announcements.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:pt-6">
          <div className="flex items-center justify-between gap-2.5 sm:gap-4 rounded-2xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs shadow-[0_10px_28px_-18px_rgba(9,9,11,0.14)] backdrop-blur-xl sm:text-sm dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                <Megaphone className="h-3.5 w-3.5" />
              </span>
              <span className="truncate font-semibold text-[#09090b] dark:text-zinc-100">
                {locale === "en" ? announcements[0].titleEn : announcements[0].title}
              </span>
            </div>
            <Link
              href="/announcements"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-black/[0.09] bg-[#f7f6f2] px-2.5 py-1 text-[11px] sm:px-3 sm:text-xs font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white dark:border-white/12 dark:bg-white/[0.07] dark:text-zinc-100 dark:hover:bg-white dark:hover:text-[#09090b]"
            >
              {tHome("viewAllFaq")}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}

      <StorefrontCatalog
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          nameEn: c.nameEn,
          icon: c.icon,
        }))}
        products={catalogProducts}
      />

      <RemoteSetupBanner settings={remoteSetup} locale={locale} />

      <HomeBentoFaq
        locale={locale}
        featuresTitle={tHome("featuresTitle")}
        faqTitle={tHome("faqPreviewTitle")}
        viewAllLabel={tHome("viewAllFaq")}
        faqs={faqs.map((f) => ({
          id: f.id,
          title: f.title,
          titleEn: f.titleEn,
          content: f.content,
          contentEn: f.contentEn,
        }))}
        tutorials={tutorials.map((t) => ({
          id: t.id,
          title: t.title,
          titleEn: t.titleEn,
          content: t.content,
          contentEn: t.contentEn,
        }))}
      />
    </div>
  );
}
