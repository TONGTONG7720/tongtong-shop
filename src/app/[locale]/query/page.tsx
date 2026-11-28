"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  ClipboardPaste,
  Hash,
  KeyRound,
  Loader2,
  Lock,
  MonitorSmartphone,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Eye,
  EyeOff,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";

export default function QueryOrderPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();

  const [orderNo, setOrderNo] = React.useState(searchParams.get("orderNo") ?? "");
  const [queryPassword, setQueryPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function handlePasteOrderNo() {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setOrderNo(text.trim());
      }
    } catch {
      // Clipboard read not permitted
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNo: orderNo.trim(),
          queryPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? "Order not found or password incorrect" : "订单号或查询密码不正确"));
        return;
      }
      router.push(`/orders/${data.orderNo}`);
    } catch {
      setError(isEn ? "Network error, please retry." : "网络连接异常，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  const lookupFeatures = isEn
    ? [
        {
          icon: KeyRound,
          code: "01",
          title: "Instant Keys, IP & Official API Keys",
          desc: "Revisit your card codes, residential IP credentials, SMS tokens, and New-API redemption codes anytime.",
        },
        {
          icon: Users,
          code: "02",
          title: "Live Synced Shared Seat Passwords",
          desc: "Whenever shared pool credentials rotate, your order lookup page always reflects the newest live password.",
        },
        {
          icon: MonitorSmartphone,
          code: "03",
          title: "One-Click Free Remote Setup Booking",
          desc: "Jump directly from your order detail page to our QR concierge with your order ID pre-attached.",
        },
      ]
    : [
        {
          icon: KeyRound,
          code: "01",
          title: "随时找回卡密、住宅 IP 与官 Key",
          desc: "独立兑换卡密、美国静态家宽凭证、海外接码令牌与 API 兑换码永久安全留存。",
        },
        {
          icon: Users,
          code: "02",
          title: "共享席位实时同步最新密码",
          desc: "管理员定期轮换共享账号密码后，凭订单号查询即可实时获取最新登录账密。",
        },
        {
          icon: MonitorSmartphone,
          code: "03",
          title: "携带单号一键预约免费远程装机",
          desc: "查到订单后可直接携带订单号跳转扫码页，工程师 10 分钟帮您装通对应 AI 环境。",
        },
      ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
        {/* Left 5 Cols: Architectural Context & Value Showcase */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6 lg:col-span-5"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
              <ShieldCheck className="h-3.5 w-3.5 text-[#09090b] dark:text-white" />
              <span className="font-mono uppercase tracking-[0.14em]">
                {isEn ? "Guest Order Vault" : "免登录加密查单中心"}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold leading-[1.18] tracking-tight text-[#09090b] sm:text-4xl dark:text-white">
              {isEn ? (
                <>
                  Instant Lookup,
                  <br />
                  Zero Account Required
                </>
              ) : (
                <>
                  一秒找回卡密、
                  <br />
                  实时账密与代充回执
                </>
              )}
            </h1>

            <p className="text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
              {isEn
                ? "Enter your order ID and the query password you set at checkout. Credentials stay isolated behind signed access tokens."
                : "无需注册登录，凭下单时的订单号与 4 位以上查询密码即可安全提取卡密或最新共享密码。"}
            </p>
          </div>

          <div className="space-y-3">
            {lookupFeatures.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.code}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.08 + idx * 0.06 }}
                  className="flex items-start gap-3.5 rounded-2xl border border-black/[0.07] bg-white/90 p-4 shadow-[0_10px_28px_-20px_rgba(9,9,11,0.14)] dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-zinc-400">
                        {item.code}
                      </span>
                      <p className="text-xs font-bold text-[#09090b] dark:text-white">
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {item.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
            <span>{isEn ? "Forgot order ID?" : "忘记订单号？"}</span>
            <Link
              href="/tickets/new"
              className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] underline-offset-4 hover:underline dark:text-white"
            >
              {isEn ? "Submit payment screenshot" : "凭支付截图工单秒查"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <span className="opacity-40">·</span>
            <Link
              href="/login"
              className="font-semibold text-[#09090b] underline-offset-4 hover:underline dark:text-white"
            >
              {isEn ? "Sign in for history" : "登录查看全部订单"}
            </Link>
          </div>
        </motion.div>

        {/* Right 7 Cols: Sculpted Porcelain Lookup Console */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7"
        >
          <div className="relative overflow-hidden rounded-[30px] border border-black/[0.08] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f4f1ea] p-7 shadow-[0_28px_70px_-32px_rgba(9,9,11,0.18),inset_0_1px_0_rgba(255,255,255,1)] sm:p-9 dark:border-white/10 dark:from-[#12151e] dark:via-[#0e1017] dark:to-[#0a0c12] dark:shadow-[0_32px_80px_-32px_rgba(0,0,0,0.75)]">
            <div className="bg-tech-dots pointer-events-none absolute inset-0 opacity-35 dark:opacity-20" />

            <div className="relative space-y-6">
              {/* Console Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-5 dark:border-white/[0.08]">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#09090b] text-white shadow-[0_12px_24px_-10px_rgba(9,9,11,0.5)] dark:bg-white dark:text-[#09090b]">
                    <Search className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
                      {isEn ? "Verify & Open Order" : "验证凭据并查看发货详情"}
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isEn
                        ? "Signed cookie session · Rate-limited anti-brute-force"
                        : "签名 Cookie 鉴权 · Redis 防暴力枚举保护"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 font-mono text-[10px] font-semibold text-[#09090b] dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  TLS 1.3 VAULT
                </span>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#09090b] dark:text-zinc-200">
                      {isEn ? "Order Number" : "订单号"} <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteOrderNo}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-[#09090b] cursor-pointer dark:text-zinc-400 dark:hover:text-white"
                    >
                      <ClipboardPaste className="h-3 w-3" />
                      {isEn ? "Paste" : "粘贴单号"}
                    </button>
                  </div>
                  <div className="group relative flex items-center">
                    <Hash className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                    <input
                      type="text"
                      required
                      placeholder={isEn ? "e.g. 20261126..." : "例如 20261126...（下单回执邮件中可查）"}
                      value={orderNo}
                      onChange={(e) => setOrderNo(e.target.value)}
                      className="h-12 w-full rounded-2xl border border-black/[0.1] bg-white pl-10 pr-4 font-mono text-sm text-[#09090b] placeholder:font-sans placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:focus:border-white/40"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                    {isEn ? "Query Password" : "订单查询密码"} <span className="text-red-500">*</span>
                  </label>
                  <div className="group relative flex items-center">
                    <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder={isEn ? "Password set during checkout" : "输入下单时设置的查询密码"}
                      value={queryPassword}
                      onChange={(e) => setQueryPassword(e.target.value)}
                      className="h-12 w-full rounded-2xl border border-black/[0.1] bg-white pl-10 pr-11 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:focus:border-white/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-shimmer group flex h-13 w-full items-center justify-between rounded-full bg-[#09090b] pl-6 pr-2 text-sm font-bold text-white shadow-[0_18px_38px_-14px_rgba(9,9,11,0.52)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
                >
                  <span className="flex items-center gap-2">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    {loading
                      ? isEn
                        ? "Verifying..."
                        : "正在校验订单..."
                      : isEn
                        ? "Lookup Order & Credentials"
                        : "立即安全查询订单"}
                  </span>
                  <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
                    <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
                  </span>
                </button>
              </form>

              {/* Bottom Supported Modes & Remote Setup Bar */}
              <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-2">
                  {(isEn
                    ? ["Card Keys", "Managed Top-Up", "Shared Seats", "New-API Codes", "Residential IP"]
                    : ["卡密秒发单", "官方代充单", "拼车实时座位", "API 兑换码", "住宅 IP / 接码"]
                  ).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-black/[0.06] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <Link
                  href="/remote-setup"
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white px-4 py-3 transition-all hover:border-black/20 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/25"
                >
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-semibold text-[#09090b] dark:text-white">
                      {isEn
                        ? "Already ordered? Book your free 1-on-1 remote setup"
                        : "已拿到卡密但不会配置环境？免费预约 1 对 1 远程装好"}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-xs text-[#09090b] dark:text-white">
                    <QrCode className="h-3.5 w-3.5" />
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
