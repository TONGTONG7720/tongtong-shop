import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { normalizeProductSlug } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { getAvailableCryptoChannels } from "@/server/payments/crypto";
import { getSetting, isMockPayAvailable } from "@/server/settings";
import { Link } from "@/i18n/navigation";
import { ProductDetailShowcase } from "@/components/product-detail-showcase";
import { ProductCheckout } from "@/components/product-checkout";
import type { ProductFormField } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ renewSeatId?: string }>;
}) {
  const { locale, slug } = await params;
  const { renewSeatId } = await searchParams;
  const td = await getTranslations("delivery");

  const rawSlug = (() => {
    try {
      return decodeURIComponent(slug);
    } catch {
      return slug;
    }
  })();
  const normalizedSlug = normalizeProductSlug(rawSlug);

  const [product, user, yipay, mockPay, cryptoPay] = await Promise.all([
    prisma.product.findFirst({
      where: {
        OR: [{ slug: rawSlug }, { slug }, { slug: normalizedSlug }],
      },
      include: {
        category: true,
        skus: {
          where: { status: "ACTIVE" },
          orderBy: [{ sort: "asc" }, { price: "asc" }],
          include: {
            _count: { select: { cardKeys: { where: { status: "AVAILABLE" } } } },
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
    getCurrentUser(),
    getSetting("yipay"),
    getSetting("mockPay"),
    getSetting("cryptoPay"),
  ]);

  const cryptoChannels = getAvailableCryptoChannels(cryptoPay);

  if (!product || product.status !== "ACTIVE") {
    notFound();
  }

  const sharedAvailable = product.sharedAccounts.reduce(
    (acc, a) => acc + Math.max(0, a.maxSeats - a._count.seats),
    0
  );

  const skus = product.skus.map((s) => ({
    id: s.id,
    name: s.name,
    nameEn: s.nameEn,
    price: s.price.toFixed(2),
    originalPrice: s.originalPrice ? s.originalPrice.toFixed(2) : null,
    durationDays: s.durationDays,
    newapiQuota: s.newapiQuota,
    minQty: s.minQty,
    maxQty: s.maxQty,
    stockCount:
      product.deliveryType === "CARD"
        ? s._count.cardKeys +
          s.supplierMaps.reduce((sum, m) => sum + (m.cachedStock ?? 50), 0)
        : product.deliveryType === "SHARED"
          ? sharedAvailable
          : null,
  }));

  const formFields = Array.isArray(product.formFields)
    ? (product.formFields as unknown as ProductFormField[])
    : [];

  const categoryName = locale === "en" ? product.category.nameEn : product.category.name;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10 space-y-5 sm:space-y-6">
      {/* Top Breadcrumb & Live Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1.5 font-semibold text-[#09090b] shadow-xs transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {locale === "en" ? "Catalog" : "返回商品目录"}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <span className="font-medium">{categoryName}</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-50 hidden sm:inline" />
          <span className="hidden font-semibold text-[#09090b] sm:inline dark:text-zinc-200">
            {locale === "en" ? product.nameEn : product.name}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1.5 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span>
            {locale === "en"
              ? "24/7 Instant Fulfillment · Free Remote Setup"
              : "24/7 自动履约在线 · 含免费 1v1 远程搭环境"}
          </span>
        </div>
      </div>

      {/* Main 12-Col Split Layout */}
      <div className="grid gap-7 lg:grid-cols-12 items-start">
        <div className="min-w-0 lg:col-span-6">
          <ProductDetailShowcase
            locale={locale}
            product={{
              name: product.name,
              nameEn: product.nameEn,
              brand: product.brand,
              description: product.description,
              descriptionEn: product.descriptionEn,
              tutorial: product.tutorial,
              deliveryType: product.deliveryType,
            }}
            categoryName={categoryName}
            deliveryLabel={td(product.deliveryType)}
          />
        </div>

        <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-24">
          <ProductCheckout
            product={{
              id: product.id,
              name: product.name,
              nameEn: product.nameEn,
              deliveryType: product.deliveryType,
              requireLogin: product.requireLogin,
              formFields,
            }}
            skus={skus}
            isLoggedIn={Boolean(user)}
            yipayEnabled={yipay.enabled}
            alipayEnabled={yipay.alipayEnabled}
            wxpayEnabled={yipay.wxpayEnabled}
            usdtTrc20Enabled={cryptoChannels.usdtTrc20}
            usdtBep20Enabled={cryptoChannels.usdtBep20}
            usdtRate={cryptoPay.usdtRate}
            mockPayAvailable={isMockPayAvailable(mockPay)}
            renewSeatId={renewSeatId}
          />
        </div>
      </div>
    </div>
  );
}
