import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { normalizeProductSlug } from "@/lib/utils";
import { AFF_COOKIE_NAME, getCurrentUser } from "@/server/auth";
import { resolveBatchSkuPricing, resolveStorefrontContext } from "@/server/agent-pricing";
import { getAvailableCryptoChannels } from "@/server/payments/crypto";
import { getAvailableQrChannels } from "@/server/payments/qrpay";
import { getSetting, isMockPayAvailable } from "@/server/settings";
import { Link } from "@/i18n/navigation";
import { computeEffectiveManualSkuStock, resolveSkuSource } from "@/lib/supplier-sources";
import { ProductDetailWorkspace } from "@/components/product-detail-workspace";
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

  const cookieStore = await cookies();
  const affCookieCode = cookieStore.get(AFF_COOKIE_NAME)?.value;

  const [product, user, qrPay, mockPay, cryptoPay, pricing] = await Promise.all([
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
    getSetting("qrPay"),
    getSetting("mockPay"),
    getSetting("cryptoPay"),
    getSetting("pricing"),
  ]);

  const cryptoChannels = getAvailableCryptoChannels(cryptoPay);
  const qrChannels = getAvailableQrChannels(qrPay);

  if (!product || product.status !== "ACTIVE") {
    notFound();
  }

  const sharedAvailable = product.sharedAccounts.reduce(
    (acc, a) => acc + Math.max(0, a.maxSeats - a._count.seats),
    0
  );

  const storefrontCtx = await resolveStorefrontContext({ user, affCookieCode });
  const resolvedPriceMap = await resolveBatchSkuPricing(
    product.skus.map((s) => ({
      id: s.id,
      price: s.price,
      originalPrice: s.originalPrice,
      product: { supplierConfig: product.supplierConfig },
    })),
    storefrontCtx
  );

  const skus = product.skus.map((s) => {
    const resolved = resolvedPriceMap.get(s.id);
    const effPrice = resolved ? resolved.displayPrice : Number(s.price);
    const effOrig = resolved
      ? resolved.originalPrice
      : s.originalPrice
        ? Number(s.originalPrice)
        : null;
    return {
      id: s.id,
      name: s.name,
      nameEn: s.nameEn,
      price: effPrice.toFixed(2),
      originalPrice: effOrig ? effOrig.toFixed(2) : null,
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
            : product.deliveryType === "MANUAL"
              ? computeEffectiveManualSkuStock(
                  resolveSkuSource(product.supplierConfig, s.id),
                  pricing.autoSyncSkuStock
                )
              : null,
    };
  });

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

      {/* Main 12-Col Split Layout with live SKU <-> Purchase Details Sync */}
      <ProductDetailWorkspace
        locale={locale}
        product={{
          id: product.id,
          name: product.name,
          nameEn: product.nameEn,
          brand: product.brand,
          description: product.description,
          descriptionEn: product.descriptionEn,
          tutorial: product.tutorial,
          deliveryType: product.deliveryType,
          requireLogin: product.requireLogin,
          formFields,
        }}
        categoryName={categoryName}
        deliveryLabel={td(product.deliveryType)}
        skus={skus}
        isLoggedIn={Boolean(user)}
        alipayEnabled={qrChannels.alipay}
        wxpayEnabled={qrChannels.wxpay}
        usdtTrc20Enabled={cryptoChannels.usdtTrc20}
        usdtBep20Enabled={cryptoChannels.usdtBep20}
        usdtRate={cryptoPay.usdtRate}
        mockPayAvailable={isMockPayAvailable(mockPay)}
        renewSeatId={renewSeatId}
        isWholesaleMode={storefrontCtx.mode === "AGENT_SELF"}
      />
    </div>
  );
}
