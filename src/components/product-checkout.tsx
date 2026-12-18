"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Coins,
  CreditCard,
  Loader2,
  Lock,
  Mail,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { useRouter, Link } from "@/i18n/navigation";
import type { ProductFormField } from "@/server/orders";

export interface CheckoutSku {
  id: string;
  name: string;
  nameEn: string;
  price: string;
  originalPrice: string | null;
  durationDays: number | null;
  newapiQuota: number | null;
  minQty: number;
  maxQty: number;
  stockCount: number | null;
}

export function ProductCheckout({
  product,
  skus,
  selectedSkuId: controlledSkuId,
  onSelectSku,
  isLoggedIn,
  alipayEnabled,
  wxpayEnabled,
  usdtTrc20Enabled = false,
  usdtBep20Enabled = false,
  usdtRate = 7.2,
  mockPayAvailable,
  renewSeatId,
  isWholesaleMode = false,
}: {
  product: {
    id: string;
    name: string;
    nameEn: string;
    deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
    requireLogin: boolean;
    formFields: ProductFormField[];
  };
  skus: CheckoutSku[];
  selectedSkuId?: string;
  onSelectSku?: (skuId: string) => void;
  isLoggedIn: boolean;
  alipayEnabled: boolean;
  wxpayEnabled: boolean;
  usdtTrc20Enabled?: boolean;
  usdtBep20Enabled?: boolean;
  usdtRate?: number;
  mockPayAvailable: boolean;
  renewSeatId?: string | null;
  isWholesaleMode?: boolean;
}) {
  const t = useTranslations("product");
  const locale = useLocale();
  const isEn = locale === "en";
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [internalSkuId, setInternalSkuId] = React.useState(
    () => skus.find((s) => s.stockCount === null || s.stockCount > 0)?.id ?? skus[0]?.id ?? ""
  );
  const activeSkuId = controlledSkuId ?? internalSkuId;
  const selectedSku = skus.find((s) => s.id === activeSkuId) ?? skus[0];

  React.useEffect(() => {
    if (controlledSkuId !== undefined) return;
    if (!skus.some((s) => s.id === internalSkuId) && skus[0]?.id) {
      setInternalSkuId(skus[0].id);
    }
  }, [controlledSkuId, internalSkuId, skus]);

  function handleSelectSku(sku: CheckoutSku) {
    if (controlledSkuId === undefined) {
      setInternalSkuId(sku.id);
    }
    onSelectSku?.(sku.id);
    setQuantity((q) => Math.max(sku.minQty, Math.min(sku.maxQty, q)));
  }

  const [quantity, setQuantity] = React.useState(selectedSku?.minQty ?? 1);
  const [couponCode, setCouponCode] = React.useState("");
  const [appliedCoupon, setAppliedCoupon] = React.useState("");
  const [discountAmount, setDiscountAmount] = React.useState("0.00");
  const [totalAmount, setTotalAmount] = React.useState(
    selectedSku ? (Number(selectedSku.price) * (selectedSku.minQty ?? 1)).toFixed(2) : "0.00"
  );

  const [guestEmail, setGuestEmail] = React.useState("");
  const [queryPassword, setQueryPassword] = React.useState("");
  const [formData, setFormData] = React.useState<Record<string, string>>({});

  type ChannelChoice = "alipay" | "wxpay" | "usdt_trc20" | "usdt_bep20" | "mock";
  const defaultChannel: ChannelChoice =
    alipayEnabled
      ? "alipay"
      : wxpayEnabled
        ? "wxpay"
        : usdtTrc20Enabled
          ? "usdt_trc20"
          : usdtBep20Enabled
            ? "usdt_bep20"
            : mockPayAvailable
              ? "mock"
              : "alipay";
  const [payChannel, setPayChannel] = React.useState<ChannelChoice>(defaultChannel);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (!selectedSku || !appliedCoupon) return;
    const sub = (Number(selectedSku.price) * quantity).toFixed(2);
    let active = true;
    fetch("/api/orders/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skuId: selectedSku.id,
        quantity,
        couponCode: appliedCoupon,
        guestEmail: guestEmail || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.error) {
          setError(data.error);
          setAppliedCoupon("");
          setDiscountAmount("0.00");
          setTotalAmount(sub);
        } else {
          setDiscountAmount(data.discountAmount);
          setTotalAmount(data.totalAmount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedSku, quantity, appliedCoupon, guestEmail]);

  function handleApplyCoupon(overrideCode?: string) {
    setError("");
    const code = (overrideCode ?? couponCode).trim().toUpperCase();
    if (!code) {
      setAppliedCoupon("");
      return;
    }
    setCouponCode(code);
    setAppliedCoupon(code);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSku) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skuId: selectedSku.id,
          quantity: product.deliveryType === "SHARED" ? 1 : quantity,
          payChannel,
          couponCode: appliedCoupon || undefined,
          formData: Object.keys(formData).length > 0 ? formData : undefined,
          guestEmail: isLoggedIn ? undefined : guestEmail,
          queryPassword: isLoggedIn ? undefined : queryPassword,
          renewSeatId: renewSeatId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "下单失败");
        return;
      }
      if (data.payUrl) {
        window.location.href = data.payUrl;
      } else {
        router.push(`/orders/${data.orderNo}`);
      }
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  }

  if (!selectedSku) {
    return (
      <div className="rounded-[28px] border border-black/[0.08] bg-white p-8 text-center text-sm text-zinc-500 dark:border-white/10 dark:bg-[#10121a]">
        暂无可用规格
      </div>
    );
  }

  const subtotal = (Number(selectedSku.price) * quantity).toFixed(2);
  const displayDiscount = appliedCoupon ? discountAmount : "0.00";
  const displayTotal = appliedCoupon ? totalAmount : subtotal;
  const blockedByLogin = product.requireLogin && !isLoggedIn;
  const isOutOfStock = selectedSku.stockCount !== null && selectedSku.stockCount <= 0;

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-[28px] border border-black/[0.08] bg-white p-4 shadow-[0_24px_60px_-30px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] sm:p-8 dark:border-white/10 dark:bg-[#10121a] dark:shadow-[0_28px_70px_-30px_rgba(0,0,0,0.75)]"
    >
      {/* Top Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
              {isEn ? "Configure & Instant Checkout" : "选择配置并下单"}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {isEn
                ? "Auto delivery · Free remote setup included"
                : "付款秒级履约 · 含 1 对 1 免费远程搭环境"}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-black/[0.08] bg-[#f7f6f2] px-2.5 py-1 font-mono text-[10px] font-semibold text-zinc-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
          <ShieldCheck className="h-3 w-3 text-[#09090b] dark:text-white" />
          SSL SECURED
        </span>
      </div>

      {isWholesaleMode && (
        <div className="mb-5 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
          {isEn
            ? "Agent Wholesale Tier Pricing Active (Coupons disabled on wholesale orders)"
            : "当前正按您的代理专属拿货价结算（批发订单不支持叠加优惠码）"}
        </div>
      )}

      {renewSeatId && (
        <div className="mb-5 rounded-2xl border border-black/15 bg-[#f4f2ec] px-4 py-3 text-xs font-semibold text-[#09090b] dark:border-white/15 dark:bg-white/[0.06] dark:text-white">
          {t("renewBanner")}
        </div>
      )}

      {blockedByLogin && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-black/15 bg-[#f7f5f0] p-4 text-xs font-medium text-[#09090b] dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-100">
          <span className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            {t("loginRequiredNotice")}
          </span>
          <Link
            href="/login"
            className="shrink-0 rounded-full bg-[#09090b] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#09090b]"
          >
            {isEn ? "Sign In" : "去登录"}
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Animated Monochrome SKU Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold tracking-wide text-[#09090b] dark:text-zinc-200">
              {t("selectSku")}
            </label>
            <span className="font-mono text-[10px] text-zinc-400">
              {skus.length} {isEn ? "OPTIONS" : "个规格可选"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {skus.map((sku) => {
              const active = sku.id === selectedSku.id;
              const out = sku.stockCount !== null && sku.stockCount <= 0;
              const pNum = Number(sku.price);
              const oNum = sku.originalPrice ? Number(sku.originalPrice) : null;
              const savePct =
                oNum && oNum > pNum ? Math.round(((oNum - pNum) / oNum) * 100) : null;

              return (
                <motion.button
                  key={sku.id}
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                  onClick={() => handleSelectSku(sku)}
                  className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer ${
                    active
                      ? "border-[#09090b] bg-[#09090b] text-white shadow-[0_18px_36px_-18px_rgba(9,9,11,0.55)] dark:border-white dark:bg-white dark:text-[#09090b]"
                      : "border-black/[0.08] bg-[#faf9f6] text-[#09090b] hover:border-black/22 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-100 dark:hover:border-white/25"
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 text-sm font-bold leading-snug break-words">
                      {isEn ? sku.nameEn : sku.name}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        active
                          ? "border-white bg-white text-[#09090b] dark:border-[#09090b] dark:bg-[#09090b] dark:text-white"
                          : "border-black/15 dark:border-white/20"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                    <span className="text-2xl font-extrabold tracking-tight">¥{sku.price}</span>
                    {sku.originalPrice && (
                      <span
                        className={`text-xs line-through ${
                          active ? "text-zinc-400 dark:text-zinc-500" : "text-zinc-400"
                        }`}
                      >
                        ¥{sku.originalPrice}
                      </span>
                    )}
                    {savePct && savePct >= 5 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          active
                            ? "bg-white/15 text-white dark:bg-black/10 dark:text-[#09090b]"
                            : "bg-black/[0.06] text-[#09090b] dark:bg-white/10 dark:text-zinc-200"
                        }`}
                      >
                        -{savePct}%
                      </span>
                    )}
                  </div>

                  {sku.stockCount !== null && (
                    <span
                      className={`mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] ${
                        out
                          ? "text-red-400"
                          : active
                            ? "text-zinc-300 dark:text-zinc-600"
                            : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          out ? "bg-red-400" : "bg-emerald-400"
                        }`}
                      />
                      {out ? (isEn ? "Out of stock" : "暂时缺货") : isEn ? `Stock ${sku.stockCount}` : `现货余 ${sku.stockCount}`}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Sculpted Quantity Stepper */}
        {product.deliveryType !== "SHARED" && (
          <div className="flex items-center justify-between rounded-2xl border border-black/[0.08] bg-[#faf9f6] px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <div>
              <label className="block text-xs font-bold text-[#09090b] dark:text-white">
                {t("quantity")}
              </label>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isEn
                  ? `Range ${selectedSku.minQty} – ${selectedSku.maxQty}`
                  : `单笔限购 ${selectedSku.minQty} – ${selectedSku.maxQty} 件`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(selectedSku.minQty, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/12 bg-white text-[#09090b] transition-colors hover:border-[#09090b] hover:bg-[#09090b] hover:text-white cursor-pointer dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                min={selectedSku.minQty}
                max={selectedSku.maxQty}
                value={quantity}
                onChange={(e) =>
                  setQuantity(
                    Math.max(
                      selectedSku.minQty,
                      Math.min(selectedSku.maxQty, Number(e.target.value) || 1)
                    )
                  )
                }
                className="h-8 w-14 rounded-lg border border-black/[0.08] bg-white text-center font-mono text-sm font-bold text-[#09090b] outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-white/[0.06] dark:text-white"
              />
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(selectedSku.maxQty, q + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/12 bg-white text-[#09090b] transition-colors hover:border-[#09090b] hover:bg-[#09090b] hover:text-white cursor-pointer dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Custom Product Form Fields (e.g. Manual Top-Up Email) */}
        {product.formFields.length > 0 && (
          <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
            {product.formFields.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {isEn && field.labelEn ? field.labelEn : field.label}
                  {field.required && <span className="ml-1 text-red-500">*</span>}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    required={field.required}
                    rows={3}
                    value={formData[field.key] ?? ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#09090b] outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                  />
                ) : (
                  <input
                    type={
                      field.type === "email"
                        ? "email"
                        : field.type === "password"
                          ? "password"
                          : "text"
                    }
                    required={field.required}
                    value={formData[field.key] ?? ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3.5 text-sm text-[#09090b] outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Guest Checkout Email & Query Password */}
        {!isLoggedIn && (
          <div className="grid gap-4 border-t border-black/[0.06] pt-5 sm:grid-cols-2 dark:border-white/[0.08]">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {t("guestEmail")} <span className="text-red-500">*</span>
              </label>
              <div className="group relative flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3.5 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {t("queryPassword")} <span className="text-red-500">*</span>
              </label>
              <div className="group relative flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                <input
                  type="password"
                  required
                  minLength={4}
                  placeholder={isEn ? "Min 4 chars for lookup" : "至少 4 位，用于后续查单"}
                  value={queryPassword}
                  onChange={(e) => setQueryPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3.5 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                />
              </div>
            </div>
          </div>
        )}

        {/* Coupon Bar with One-Click Quick Apply Hint */}
        {!isWholesaleMode && (
          <div className="space-y-2 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
            <div className="flex gap-2">
              <div className="group relative flex min-w-0 flex-1 items-center">
                <Tag className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                <input
                  type="text"
                  placeholder={t("couponPlaceholder")}
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3.5 font-mono text-xs text-[#09090b] placeholder:font-sans placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                />
              </div>
              <button
                type="button"
                onClick={() => handleApplyCoupon()}
                className="h-11 shrink-0 rounded-xl border border-black/[0.12] bg-white px-4 sm:px-5 text-xs font-bold text-[#09090b] transition-all hover:border-[#09090b] hover:bg-[#09090b] hover:text-white cursor-pointer dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white dark:hover:text-[#09090b]"
              >
                {t("applyCoupon")}
              </button>
            </div>
            {!appliedCoupon && (
              <button
                type="button"
                onClick={() => handleApplyCoupon("WELCOME10")}
                className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 transition-colors hover:text-[#09090b] cursor-pointer dark:text-zinc-400 dark:hover:text-white"
              >
                <span className="rounded bg-[#f3f1ec] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#09090b] dark:bg-white/10 dark:text-zinc-100">
                  WELCOME10
                </span>
                <span>
                  {isEn ? "Tap to apply 10% welcome discount" : "点此一键使用新客 9 折优惠码"}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Monochrome Payment Channel Selector */}
        <div className="space-y-2.5">
          <label className="block text-xs font-bold tracking-wide text-[#09090b] dark:text-zinc-200">
            {t("payMethod")}
          </label>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
            {alipayEnabled && (
              <button
                type="button"
                onClick={() => setPayChannel("alipay")}
                className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  payChannel === "alipay"
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.09] bg-[#faf9f6] text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 shrink-0" />
                {t("alipay")}
              </button>
            )}
            {wxpayEnabled && (
              <button
                type="button"
                onClick={() => setPayChannel("wxpay")}
                className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  payChannel === "wxpay"
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.09] bg-[#faf9f6] text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 shrink-0" />
                {t("wxpay")}
              </button>
            )}
            {usdtTrc20Enabled && (
              <button
                type="button"
                onClick={() => setPayChannel("usdt_trc20")}
                className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  payChannel === "usdt_trc20"
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.09] bg-[#faf9f6] text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <Coins className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                {t("usdtTrc20")}
              </button>
            )}
            {usdtBep20Enabled && (
              <button
                type="button"
                onClick={() => setPayChannel("usdt_bep20")}
                className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  payChannel === "usdt_bep20"
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.09] bg-[#faf9f6] text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                {t("usdtBep20")}
              </button>
            )}
            {mockPayAvailable && (
              <button
                type="button"
                onClick={() => setPayChannel("mock")}
                className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 sm:px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  payChannel === "mock"
                    ? "border-[#09090b] bg-[#09090b] text-white shadow-sm dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.09] bg-[#faf9f6] text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                {t("mockPay")}
              </button>
            )}
          </div>
        </div>

        {/* Animated Price Summary Box */}
        <div className="rounded-2xl border border-black/[0.07] bg-[#f8f7f3] p-4 space-y-2 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>{t("subtotal")}</span>
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              ¥{subtotal}
            </span>
          </div>
          {Number(displayDiscount) > 0 && (
            <div className="flex justify-between text-xs font-medium text-[#09090b] dark:text-emerald-300">
              <span>
                {t("discount")} ({appliedCoupon})
              </span>
              <span className="font-mono font-bold">-¥{displayDiscount}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
            <span className="text-xs font-bold text-[#09090b] dark:text-zinc-200">
              {t("total")}
            </span>
            <div className="overflow-hidden text-right">
              <AnimatePresence mode="wait">
                <motion.span
                  key={displayTotal}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="block font-mono text-3xl font-extrabold tracking-tight text-[#09090b] tabular-nums dark:text-white"
                >
                  ¥{displayTotal}
                </motion.span>
              </AnimatePresence>
              {payChannel.startsWith("usdt_") && usdtRate > 0 && (
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  ≈ {(Number(displayTotal) / usdtRate).toFixed(2)} USDT
                </p>
              )}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.07] px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sculpted Pure-Black Submit Pill */}
        <button
          type="submit"
          disabled={loading || blockedByLogin || isOutOfStock}
          className="btn-shimmer group relative flex h-12 sm:h-13 w-full items-center justify-between rounded-full bg-[#09090b] pl-5 sm:pl-6 pr-2 text-xs sm:text-sm font-bold text-white shadow-[0_20px_40px_-16px_rgba(9,9,11,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] hover:shadow-[0_24px_46px_-16px_rgba(9,9,11,0.62)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
        >
          <span className="flex items-center gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading
              ? isEn
                ? "Creating Order..."
                : "正在安全创建订单..."
              : isOutOfStock
                ? isEn
                  ? "Selected Option Out of Stock"
                  : "当前规格暂时缺货（请切换其他规格）"
                : `${t("submitOrder")} · ¥${displayTotal}`}
          </span>
          <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
            <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
          </span>
        </button>
      </form>
    </motion.div>
  );
}
