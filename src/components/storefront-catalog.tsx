"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  Check,
  LayoutGrid,
  MonitorSmartphone,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BrandIcon } from "@/components/brand-icon";

export interface CatalogCategory {
  id: string;
  name: string;
  nameEn: string;
  icon?: string | null;
}

export interface CatalogProduct {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  brand: string;
  deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
  minPrice: string;
  originalPrice: string | null;
  skuCount: number;
  stockCount: number | null;
}

const BRAND_META: Record<string, { label: string; remoteIncluded: boolean }> = {
  openai: { label: "OPENAI · CODEX", remoteIncluded: true },
  codex: { label: "OPENAI · CODEX", remoteIncluded: true },
  claude: { label: "ANTHROPIC · CLAUDE", remoteIncluded: true },
  grok: { label: "XAI · GROK", remoteIncluded: true },
  gemini: { label: "GOOGLE · GEMINI", remoteIncluded: true },
  muse: { label: "MUSE STUDIO", remoteIncluded: true },
  cursor: { label: "CURSOR IDE", remoteIncluded: true },
  proxy: { label: "RESIDENTIAL IP", remoteIncluded: true },
  sms: { label: "OVERSEAS SMS", remoteIncluded: false },
  api: { label: "OFFICIAL API KEY", remoteIncluded: true },
  other: { label: "AI SERVICE", remoteIncluded: true },
};

const DELIVERY_PERKS: Record<string, { zh: string[]; en: string[] }> = {
  CARD: {
    zh: ["付款秒发独立卡密，即买即用", "支持免登录查单与永久留存"],
    en: ["Instant automated key delivery", "Guest lookup & email receipt"],
  },
  MANUAL: {
    zh: ["官方正版渠道极速代充开通", "完成后自动回传订阅回执单号"],
    en: ["Official channel fast activation", "Email receipt on completion"],
  },
  SHARED: {
    zh: ["自动分配独立席位，高性价比", "后台改密前台实时同步 · 可续费"],
    en: ["Automated seat assignment", "Live password sync & renewal"],
  },
  NEWAPI: {
    zh: ["实时直连生成高并发 API 兑换码", "兼容 Claude Code / Codex / Cursor"],
    en: ["Real-time API code minting", "Works with Claude / Codex / Cursor"],
  },
};

function inferCategoryBrand(cat: CatalogCategory): string {
  const hint = `${cat.icon ?? ""} ${cat.name} ${cat.nameEn}`.toLowerCase();
  if (hint.includes("codex") || hint.includes("openai") || hint.includes("gpt")) return "codex";
  if (hint.includes("claude") || hint.includes("anthropic")) return "claude";
  if (hint.includes("grok") || hint.includes("gork") || hint.includes("xai")) return "grok";
  if (hint.includes("gemini") || hint.includes("google")) return "gemini";
  if (hint.includes("muse")) return "muse";
  if (hint.includes("ip") || hint.includes("住宅") || hint.includes("proxy")) return "proxy";
  if (hint.includes("接码") || hint.includes("sms") || hint.includes("phone")) return "sms";
  if (hint.includes("api") || hint.includes("key") || hint.includes("官")) return "api";
  return "other";
}

export function StorefrontCatalog({
  categories,
  products,
}: {
  categories: CatalogCategory[];
  products: CatalogProduct[];
}) {
  const t = useTranslations("home");
  const td = useTranslations("delivery");
  const locale = useLocale();
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();

  const [selectedCat, setSelectedCat] = React.useState<string>("all");
  const [selectedDelivery, setSelectedDelivery] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== "all" && p.categoryId !== selectedCat) return false;
      if (selectedDelivery !== "all" && p.deliveryType !== selectedDelivery) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCat, selectedDelivery, searchQuery]);

  const activeCategoryObj = categories.find((c) => c.id === selectedCat);

  return (
    <section id="catalog" className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      {/* Architectural Header + Live Search */}
      <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
            <Sparkles className="h-3 w-3 text-[#09090b] dark:text-white" />
            <span className="font-mono uppercase tracking-[0.14em]">
              {isEn ? "Curated AI & Infra Matrix" : "精选 AI 会员与开发基建"}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#09090b] sm:text-3xl dark:text-white">
            {isEn ? "Choose Your Plan & Toolkit" : "按需选购会员、IP 与官 Key"}
          </h2>
          <p className="text-xs text-zinc-500 sm:text-sm dark:text-zinc-400">
            {isEn
              ? "Codex, Claude, Grok, Gemini, Muse, Residential IPs, Overseas SMS & Official API Keys — all backed by free 1-on-1 remote setup."
              : "覆盖 Codex / Claude / Grok / Gemini / Muse 会员及住宅 IP、国外接码、API 官 Key，购会员均免费附赠 1 对 1 远程搭环境。"}
          </p>
        </div>

        {/* Sleek Search Bar */}
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? "Search Codex, Claude, IP, Key..." : "搜索 Claude / 住宅IP / 接码 / Key..."}
            className="h-11 w-full rounded-full border border-black/[0.09] bg-white pl-10 pr-9 text-xs text-[#09090b] placeholder:text-zinc-400 shadow-[0_6px_20px_-12px_rgba(9,9,11,0.14)] outline-none transition-all focus:border-[#09090b] focus:ring-4 focus:ring-black/[0.05] dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100 dark:focus:border-white/35"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sculpted Porcelain Multi-Category Command Dock */}
      <div className="mb-8 space-y-3 rounded-[22px] border border-black/[0.08] bg-white/85 p-2.5 shadow-[0_14px_38px_-24px_rgba(9,9,11,0.14)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.03]">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <CategoryTab
            active={selectedCat === "all"}
            label={t("allCategories")}
            count={products.length}
            icon={<LayoutGrid className="h-3.5 w-3.5" />}
            onClick={() => setSelectedCat("all")}
          />
          {categories.map((c) => {
            const count = products.filter((p) => p.categoryId === c.id).length;
            const brandKey = inferCategoryBrand(c);
            return (
              <CategoryTab
                key={c.id}
                active={selectedCat === c.id}
                label={isEn ? c.nameEn : c.name}
                count={count}
                icon={<BrandIcon brand={brandKey} className="h-3.5 w-3.5" />}
                onClick={() => setSelectedCat(c.id)}
              />
            );
          })}
        </div>

        {/* Subtle Secondary Bar: Delivery Mode Filter & Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] px-2 pt-2.5 text-[11px] dark:border-white/[0.07]">
          <div className="no-scrollbar flex w-full sm:w-auto flex-nowrap items-center gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="mr-1.5 shrink-0 whitespace-nowrap font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              {isEn ? "DELIVERY:" : "交付方式:"}
            </span>
            {(
              [
                { id: "all", label: isEn ? "All" : "全部" },
                { id: "CARD", label: isEn ? "Instant Key" : "卡密秒发" },
                { id: "MANUAL", label: isEn ? "Top-Up" : "官方代充" },
                { id: "SHARED", label: isEn ? "Shared Seat" : "拼车席位" },
                { id: "NEWAPI", label: isEn ? "API Code" : "API 实时出码" },
              ] as const
            ).map((d) => {
              const active = selectedDelivery === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDelivery(d.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:bg-black/[0.05] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-zinc-500 dark:text-zinc-400">
            <span>
              {activeCategoryObj
                ? `${isEn ? activeCategoryObj.nameEn : activeCategoryObj.name} · `
                : ""}
              {isEn ? `${filtered.length} items` : `共 ${filtered.length} 款可选`}
            </span>
            {(selectedCat !== "all" || selectedDelivery !== "all" || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCat("all");
                  setSelectedDelivery("all");
                  setSearchQuery("");
                }}
                className="font-semibold text-[#09090b] underline-offset-4 hover:underline cursor-pointer dark:text-white"
              >
                {isEn ? "Reset" : "重置"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-black/15 bg-white/80 py-14 text-center space-y-3 dark:border-white/15 dark:bg-white/[0.02]">
          <p className="text-sm font-bold text-[#09090b] dark:text-white">
            {isEn ? "No matching services found" : "当前筛选条件下暂无对应商品"}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {isEn
              ? "Try switching categories or contact us directly for custom bulk sourcing."
              : "可切换其他分类查看，或点击重置筛选；如有定制需求可联系客服代采。"}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat("all");
              setSelectedDelivery("all");
              setSearchQuery("");
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-5 py-2 text-xs font-semibold text-white cursor-pointer dark:bg-white dark:text-[#09090b]"
          >
            {isEn ? "View All Services" : "查看全部商品"}
          </button>
        </div>
      ) : (
        <motion.div layout className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((product, idx) => (
              <SpotlightProductCard
                key={product.id}
                product={product}
                idx={idx}
                locale={locale}
                deliveryLabel={td(product.deliveryType)}
                buyLabel={t("buyNow")}
                outOfStockLabel={t("outOfStock")}
                inStockLabel={t("inStock")}
                seatsLeftLabel={t("seatsLeft")}
                reducedMotion={Boolean(prefersReducedMotion)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}

function CategoryTab({
  active,
  label,
  count,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
        active
          ? "text-white dark:text-[#09090b]"
          : "text-zinc-600 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
      }`}
    >
      {active && (
        <motion.span
          layoutId="catalogCategoryPill"
          transition={{ type: "spring", stiffness: 440, damping: 34 }}
          className="absolute inset-0 rounded-xl bg-[#09090b] shadow-[0_8px_20px_-10px_rgba(9,9,11,0.55)] dark:bg-white"
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">
        <span className="opacity-90">{icon}</span>
        <span>{label}</span>
        <span
          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
            active
              ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#09090b]"
              : "bg-black/[0.05] text-zinc-500 dark:bg-white/10 dark:text-zinc-400"
          }`}
        >
          {count}
        </span>
      </span>
    </button>
  );
}

function SpotlightProductCard({
  product,
  idx,
  locale,
  deliveryLabel,
  buyLabel,
  outOfStockLabel,
  inStockLabel,
  seatsLeftLabel,
  reducedMotion,
}: {
  product: CatalogProduct;
  idx: number;
  locale: string;
  deliveryLabel: string;
  buyLabel: string;
  outOfStockLabel: string;
  inStockLabel: string;
  seatsLeftLabel: string;
  reducedMotion: boolean;
}) {
  const isEn = locale === "en";
  const [pointer, setPointer] = React.useState({ x: 0, y: 0, active: false });
  const isOut = product.stockCount !== null && product.stockCount <= 0;
  const meta = BRAND_META[product.brand.toLowerCase()] ?? BRAND_META.other;
  const perks = DELIVERY_PERKS[product.deliveryType]?.[isEn ? "en" : "zh"] ?? [];

  const priceNum = Number(product.minPrice);
  const origNum = product.originalPrice ? Number(product.originalPrice) : null;
  const savePct =
    origNum && origNum > priceNum ? Math.round(((origNum - priceNum) / origNum) * 100) : null;

  const cleanDesc = (isEn ? product.descriptionEn : product.description).replaceAll("**", "");
  const [whole, cents] = product.minPrice.split(".");

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  }

  return (
    <motion.div
      layout
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.32, delay: Math.min(idx * 0.04, 0.2) }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPointer((p) => ({ ...p, active: false }))}
      className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-black/[0.08] bg-white p-4 sm:p-5 shadow-[0_14px_38px_-26px_rgba(9,9,11,0.16)] transition-all duration-300 hover:-translate-y-1 hover:border-black/22 hover:shadow-[0_26px_54px_-28px_rgba(9,9,11,0.22)] dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25 dark:hover:shadow-[0_28px_60px_-28px_rgba(0,0,0,0.8)]"
    >
      {/* Subtle monochrome mouse-tracking pearl sheen */}
      {!reducedMotion && (
        <div
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
          style={{
            opacity: pointer.active ? 1 : 0,
            background: `radial-gradient(320px circle at ${pointer.x}px ${pointer.y}px, rgba(9,9,11,0.045), transparent 65%)`,
          }}
        />
      )}

      {/* Top Specular Edge */}
      <div
        className="pointer-events-none absolute inset-x-8 top-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgba(9,9,11,0.22), transparent)",
        }}
      />

      {/* Upper Block: Sculpted Icon + Title + Minimalist Badges */}
      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] text-white shadow-[0_10px_22px_-10px_rgba(9,9,11,0.55)] transition-transform duration-300 group-hover:scale-105 dark:bg-white dark:text-[#09090b]">
              <BrandIcon brand={product.brand} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                {meta.label}
              </span>
              <h3 className="mt-0.5 line-clamp-2 text-[15px] sm:text-[16px] font-bold leading-snug tracking-tight text-[#09090b] dark:text-white">
                {isEn ? product.nameEn : product.name}
              </h3>
            </div>
          </div>

          {savePct && savePct >= 5 && (
            <span className="shrink-0 rounded-full border border-black/[0.08] bg-[#f4f2ec] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#09090b] dark:border-white/12 dark:bg-white/10 dark:text-zinc-100">
              -{savePct}%
            </span>
          )}
        </div>

        {/* Clean Neutral Micro-Tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg border border-black/[0.07] bg-[#f8f7f3] px-2.5 py-1 text-[11px] font-medium text-[#09090b] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200">
            <Zap className="h-3 w-3 text-zinc-600 dark:text-zinc-300" />
            {deliveryLabel}
          </span>
          {meta.remoteIncluded && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-black/[0.06] bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-300">
              <MonitorSmartphone className="h-3 w-3" />
              {isEn ? "Free Remote Setup" : "送免费远程搭环境"}
            </span>
          )}
          {product.skuCount > 1 && (
            <span className="inline-flex items-center rounded-lg border border-black/[0.06] px-2 py-1 font-mono text-[10px] font-semibold text-zinc-500 dark:border-white/10 dark:text-zinc-400">
              {product.skuCount} {isEn ? "Tiers" : "套餐"}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2 dark:text-zinc-400">
          {cleanDesc}
        </p>

        {/* Perks */}
        <ul className="space-y-1.5 border-t border-black/[0.05] pt-3.5 text-xs text-zinc-600 dark:border-white/[0.07] dark:text-zinc-400">
          {perks.map((perk) => (
            <li key={perk} className="flex items-center gap-2">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-[#09090b] dark:bg-white/10 dark:text-zinc-200">
                <Check className="h-2.5 w-2.5" />
              </span>
              <span className="truncate">{perk}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom Pricing & Sculpted Pure-Black CTA */}
      <div className="relative z-10 mt-5 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
        <div className="mb-3 flex items-center justify-between text-[11px]">
          {product.stockCount === null ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#09090b] dark:bg-white" />
              {inStockLabel}
            </span>
          ) : isOut ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-red-500">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              {outOfStockLabel}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {product.deliveryType === "SHARED" ? seatsLeftLabel : inStockLabel}:{" "}
              <strong className="font-mono text-[#09090b] dark:text-white">
                {product.stockCount}
              </strong>
            </span>
          )}
          <span className="font-mono text-[10px] text-zinc-400">24/7 AUTO</span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="flex items-baseline gap-1 tabular-nums">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">¥</span>
            <span className="text-[30px] font-extrabold leading-none tracking-tight text-[#09090b] dark:text-white">
              {whole}
            </span>
            <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">.{cents}</span>
            {product.originalPrice && (
              <span className="ml-1.5 text-xs text-zinc-400 line-through">
                ¥{product.originalPrice}
              </span>
            )}
          </div>

          <Link
            href={`/products/${encodeURIComponent(product.slug)}`}
            className={`group/btn inline-flex h-10 items-center gap-2 rounded-full pl-4 pr-1.5 text-xs font-semibold transition-all duration-200 ${
              isOut
                ? "border border-black/15 bg-transparent text-zinc-500 dark:border-white/15"
                : "bg-[#09090b] text-white shadow-[0_12px_24px_-10px_rgba(9,9,11,0.5)] hover:-translate-y-0.5 hover:bg-[#18181b] active:scale-[0.98] dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
            }`}
          >
            <span>{buyLabel}</span>
            <span
              className={`relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full ${
                isOut
                  ? "bg-black/5 text-zinc-500"
                  : "bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white"
              }`}
            >
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-5" />
              <ArrowRight className="absolute h-3.5 w-3.5 -translate-x-5 transition-transform duration-300 group-hover/btn:translate-x-0" />
            </span>
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
