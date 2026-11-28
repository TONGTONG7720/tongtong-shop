"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  Hash,
  LifeBuoy,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  MonitorSmartphone,
  QrCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";

const ISSUE_PRESETS = [
  {
    id: "card",
    label: "卡密无法兑换",
    labelEn: "Key Redemption Issue",
    subject: "【卡密售后】兑换码提示异常或无法激活",
    hint: "请填写您的订单号、兑换时的提示截图文字或具体报错信息，核实后秒补新卡。",
  },
  {
    id: "topup",
    label: "代充进度催单",
    labelEn: "Top-Up Status",
    subject: "【代充咨询】查询官方代充进度 / 补充账号信息",
    hint: "如开启了两步验证或需要补充临时登录码，请在此说明方便客服极速处理。",
  },
  {
    id: "shared",
    label: "共享密码同步",
    labelEn: "Shared Seat Sync",
    subject: "【拼车席位】账号密码更新或登录异常处理",
    hint: "请告知登录时遇到的提示，客服将第一时间为您同步或切换新席位。",
  },
  {
    id: "infra",
    label: "IP / API 官 Key 异常",
    labelEn: "IP / API Key Issue",
    subject: "【基建售后】住宅 IP 连接超时或 API Key 调用报错",
    hint: "请附上客户端类型（Clash/Codex/Claude Code）及报错状态码（如 403/429）。",
  },
  {
    id: "lookup",
    label: "找回订单 / 退款",
    labelEn: "Missing Order / Refund",
    subject: "【订单协助】付款未跳转找回单号或申请售后",
    hint: "请附上支付时间、付款金额及您的接收邮箱，客服将快速定位补发。",
  },
];

export default function NewTicketPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const isEn = locale === "en";
  const prefersReducedMotion = useReducedMotion();

  const [isLoggedIn, setIsLoggedIn] = React.useState<boolean | null>(null);
  const [selectedPreset, setSelectedPreset] = React.useState<string>("");
  const [orderNo, setOrderNo] = React.useState(searchParams.get("orderNo") ?? "");
  const [queryPassword, setQueryPassword] = React.useState("");
  const [guestEmail, setGuestEmail] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [content, setContent] = React.useState("");
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setIsLoggedIn(Boolean(d.user)))
      .catch(() => setIsLoggedIn(false));
  }, []);

  function applyPreset(preset: (typeof ISSUE_PRESETS)[number]) {
    setSelectedPreset(preset.id);
    setSubject(isEn ? preset.labelEn : preset.subject);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          content,
          orderNo: orderNo.trim() || undefined,
          queryPassword: queryPassword || undefined,
          guestEmail: guestEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? "Submission failed" : "提交失败，请检查订单号与查询密码"));
        return;
      }
      if (isLoggedIn) {
        router.push("/user/tickets");
      } else {
        setSuccess(true);
      }
    } catch {
      setError(isEn ? "Network error" : "网络连接失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  const activePresetObj = ISSUE_PRESETS.find((p) => p.id === selectedPreset);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left 5 Cols: Support Triage, Fast-Track Remote Setup & SLA Cards */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6 lg:col-span-5"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1 text-[11px] font-medium text-zinc-600 shadow-xs dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
              <LifeBuoy className="h-3.5 w-3.5 text-[#09090b] dark:text-white" />
              <span className="font-mono uppercase tracking-[0.14em]">
                {isEn ? "Support Desk & SLA" : "售后工单与技术支持"}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold leading-[1.18] tracking-tight text-[#09090b] sm:text-4xl dark:text-white">
              {isEn ? (
                <>
                  Every Order Backed by
                  <br />
                  Human Engineers
                </>
              ) : (
                <>
                  遇到任何问题，
                  <br />
                  我们全程人工兜底解决
                </>
              )}
            </h1>

            <p className="text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
              {isEn
                ? "Both registered members and guest buyers can submit support tickets with an order number and query password."
                : "无论是卡密售后、代充进度追踪还是账号异常，未登录用户也可直接凭订单号与查询密码极速提交工单。"}
            </p>
          </div>

          {/* Fast-Track Obsidian Card: Free Remote Setup is even faster! */}
          <Link
            href="/remote-setup"
            className="group block overflow-hidden rounded-[26px] border border-black/15 bg-[#09090b] p-5 text-white shadow-[0_24px_56px_-26px_rgba(9,9,11,0.58)] transition-all duration-300 hover:-translate-y-0.5 dark:border-white/15"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-bold text-white">
                <Sparkles className="h-3 w-3" />
                {isEn ? "FAST TRACK · 10 MIN" : "更快通道 · 10 分钟解决"}
              </span>
              <MonitorSmartphone className="h-4 w-4 text-zinc-400" />
            </div>
            <h2 className="mt-3 text-base font-bold text-white">
              {isEn
                ? "Need CLI / Proxy Setup Help? Book Free Remote Support"
                : "需要配置 AI 环境？直接扫码免费远程更快！"}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              {isEn
                ? "For Claude Code, Codex CLI (GPT-6.2 Astra), Cursor, or residential IP configuration, scan our QR to connect directly with an engineer."
                : "如果是 Claude Code、Codex CLI (GPT-6.2 Astra)、住宅 IP 或客户端代理配置问题，无需等工单，直接扫码免费 1 对 1 远程装通。"}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#09090b] transition-transform duration-200 group-hover:scale-[1.02]">
              <QrCode className="h-3.5 w-3.5" />
              <span>{isEn ? "Open Remote Setup QR" : "扫码预约免费远程安装"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          {/* 3 Monochrome SLA Assurance Tiles */}
          <div className="space-y-2.5">
            {[
              {
                icon: Clock,
                title: isEn ? "~15 Min Average Response" : "平均 15 分钟人工极速响应",
                desc: isEn
                  ? "Live engineers on duty daily 09:00–24:00."
                  : "每日 09:00 - 24:00 实时值守处理工单并推送邮件通知。",
              },
              {
                icon: ShieldCheck,
                title: isEn ? "100% Replacement Guarantee" : "无效卡密秒补或原路包赔",
                desc: isEn
                  ? "Verified defective keys are replaced immediately or refunded."
                  : "经核实确属卡密失效或渠道异常，第一时间补发新卡或全额退回。",
              },
              {
                icon: MessageSquare,
                title: isEn ? "Guest Ticket Supported" : "免登录亦可关联订单追踪",
                desc: isEn
                  ? "Submit securely with Order ID + Query Password, no login needed."
                  : "游客下单只需输入单号与查询密码即可提交，回复同步发送至邮箱。",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-black/[0.07] bg-white/90 px-4 py-3.5 shadow-[0_8px_24px_-18px_rgba(9,9,11,0.12)] dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] dark:bg-white/10 dark:text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#09090b] dark:text-white">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Right 7 Cols: Interactive Porcelain Ticket Composer */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7"
        >
          <div className="relative overflow-hidden rounded-[30px] border border-black/[0.08] bg-white p-6 shadow-[0_28px_70px_-32px_rgba(9,9,11,0.16),inset_0_1px_0_rgba(255,255,255,1)] sm:p-8 dark:border-white/10 dark:bg-[#10121a] dark:shadow-[0_32px_80px_-32px_rgba(0,0,0,0.75)]">
            <AnimatePresence mode="wait">
              {success ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-10 text-center space-y-5"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#09090b] text-white shadow-lg dark:bg-white dark:text-[#09090b]">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xl font-extrabold text-[#09090b] dark:text-white">
                      {isEn ? "Support Ticket Submitted!" : "售后工单已成功受理！"}
                    </h2>
                    <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
                      {isEn
                        ? "Our support engineer has received your request and will reply via your contact email shortly."
                        : "客服工程师已收到您的工单，核实处理后将第一时间通过您留下的联系邮箱或订单联系您。"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Link
                      href="/remote-setup"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-5 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-[#09090b]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      {isEn ? "Or Scan QR for Live Help" : "加好友加速处理"}
                    </Link>
                    <Link
                      href="/"
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-5 py-2.5 text-xs font-bold text-[#09090b] dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                    >
                      {isEn ? "Back to Store" : "返回商店首页"}
                    </Link>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="form" className="space-y-6">
                  {/* Composer Header */}
                  <div className="flex items-center justify-between border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                    <div>
                      <h2 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
                        {isEn ? "Create a Support Ticket" : "提交售后工单"}
                      </h2>
                      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {isEn
                          ? "Pick a quick issue category or describe your question directly"
                          : "可点选下方常见场景快速填充标题，或直接填写详细问题描述"}
                      </p>
                    </div>
                    <span className="rounded-full border border-black/[0.08] bg-[#f7f6f2] px-2.5 py-1 font-mono text-[10px] font-semibold text-zinc-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                      {isLoggedIn ? (isEn ? "MEMBER" : "已登录会员") : isEn ? "GUEST OK" : "免登录可提交"}
                    </span>
                  </div>

                  {/* Quick Issue Type Presets */}
                  <div className="space-y-2">
                    <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                      {isEn ? "QUICK ISSUE TEMPLATES" : "快速选择问题场景"}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ISSUE_PRESETS.map((preset) => {
                        const active = selectedPreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                              active
                                ? "border-[#09090b] bg-[#09090b] text-white shadow-xs dark:border-white dark:bg-white dark:text-[#09090b]"
                                : "border-black/[0.08] bg-[#faf9f6] text-zinc-600 hover:border-black/20 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
                            }`}
                          >
                            {isEn ? preset.labelEn : preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ticket Form */}
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                        {isEn ? "Order Number" : "关联订单号"}{" "}
                        {isLoggedIn ? (
                          <span className="font-normal text-zinc-400">
                            {isEn ? "(Optional)" : "（选填）"}
                          </span>
                        ) : (
                          <span className="text-red-500">*</span>
                        )}
                      </label>
                      <div className="group relative flex items-center">
                        <Hash className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                        <input
                          type="text"
                          required={isLoggedIn === false}
                          placeholder={isEn ? "Enter order ID (e.g. 20261126...)" : "输入下单订单号（例如 20261126...）"}
                          value={orderNo}
                          onChange={(e) => setOrderNo(e.target.value)}
                          className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-4 font-mono text-sm text-[#09090b] placeholder:font-sans placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                        />
                      </div>
                    </div>

                    {isLoggedIn === false && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                            {isEn ? "Order Query Password" : "订单查询密码"}{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <div className="group relative flex items-center">
                            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                            <input
                              type="password"
                              required
                              placeholder={isEn ? "Set at checkout" : "下单时设置的查询密码"}
                              value={queryPassword}
                              onChange={(e) => setQueryPassword(e.target.value)}
                              className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3.5 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                            {isEn ? "Contact Email" : "联系邮箱"}{" "}
                            <span className="font-normal text-zinc-400">
                              {isEn ? "(Optional)" : "（选填）"}
                            </span>
                          </label>
                          <div className="group relative flex items-center">
                            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                            <input
                              type="email"
                              placeholder="you@example.com"
                              value={guestEmail}
                              onChange={(e) => setGuestEmail(e.target.value)}
                              className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3.5 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                        {isEn ? "Subject" : "问题标题"} <span className="text-red-500">*</span>
                      </label>
                      <div className="group relative flex items-center">
                        <FileText className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                        <input
                          type="text"
                          required
                          placeholder={isEn ? "Briefly summarize the issue" : "简述遇到的问题"}
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-4 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-[#09090b] dark:text-zinc-200">
                          {isEn ? "Details" : "详细描述"} <span className="text-red-500">*</span>
                        </label>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {content.length} / 1000
                        </span>
                      </div>
                      <textarea
                        required
                        rows={4}
                        maxLength={1000}
                        placeholder={
                          activePresetObj?.hint ??
                          (isEn
                            ? "Include error codes, OS, or screenshots text so we can resolve it faster."
                            : "请尽量附上具体报错信息、使用客户端或需要协助的内容，方便工程师一次性帮您解决")
                        }
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="w-full rounded-2xl border border-black/[0.1] bg-[#faf9f6] px-4 py-3 text-sm leading-relaxed text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.05] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40"
                      />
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
                      className="btn-shimmer group flex h-12 w-full items-center justify-between rounded-full bg-[#09090b] pl-6 pr-2 text-sm font-bold text-white shadow-[0_18px_36px_-14px_rgba(9,9,11,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
                    >
                      <span className="flex items-center gap-2">
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {loading
                          ? isEn
                            ? "Submitting..."
                            : "正在提交工单..."
                          : isEn
                            ? "Submit Support Ticket"
                            : "立即提交售后工单"}
                      </span>
                      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
                        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
                        <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
                      </span>
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
