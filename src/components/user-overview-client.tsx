"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Coins,
  Copy,
  KeyRound,
  MessageSquare,
  MonitorSmartphone,
  QrCode,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TicketPercent,
  Users,
  Wallet,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge, Card } from "@/components/ui/primitives";

export interface OverviewOrder {
  id: string;
  orderNo: string;
  productName: string;
  skuName: string;
  deliveryType: string;
  totalAmount: string;
  status: string;
  createdAtLabel: string;
}

export interface OverviewSeat {
  id: string;
  orderNo: string;
  productName: string;
  productSlug: string;
  username: string;
  password: string;
  endAtLabel: string;
}

export function UserOverviewClient({
  displayName,
  emailVerified,
  affCode,
  appUrl,
  effectiveRatePct,
  orderCount,
  completedOrderCount,
  activeSeatCount,
  openTicketCount,
  commissionBalance,
  frozenAmount,
  referralCount,
  minWithdrawAmount,
  recentOrders,
  activeSeats,
}: {
  displayName: string;
  emailVerified: boolean;
  affCode: string;
  appUrl: string;
  effectiveRatePct: string;
  orderCount: number;
  completedOrderCount: number;
  activeSeatCount: number;
  openTicketCount: number;
  commissionBalance: string;
  frozenAmount: string;
  referralCount: number;
  minWithdrawAmount: number;
  recentOrders: OverviewOrder[];
  activeSeats: OverviewSeat[];
}) {
  const prefersReducedMotion = useReducedMotion();
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const shareUrl = `${appUrl.replace(/\/+$/, "")}/?aff=${affCode}`;

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Studio Welcome Hero Card */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-[28px] border border-black/[0.08] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f2eee6] p-6 shadow-[0_22px_54px_-30px_rgba(9,9,11,0.18),inset_0_1px_0_rgba(255,255,255,1)] sm:p-7 dark:border-white/10 dark:from-[#141722] dark:via-[#10121b] dark:to-[#0a0c12]"
      >
        <div className="bg-tech-dots pointer-events-none absolute inset-0 opacity-35 dark:opacity-20" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#09090b] shadow-xs dark:border-white/12 dark:bg-white/[0.08] dark:text-zinc-100">
                <Sparkles className="h-3 w-3 text-[#D97757]" />
                MEMBER WORKSPACE
              </span>
              {emailVerified && (
                <Badge variant="green">
                  <ShieldCheck className="h-3 w-3" />
                  邮箱已验证
                </Badge>
              )}
              <Badge variant="default">推广返佣 {effectiveRatePct}%</Badge>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] sm:text-3xl dark:text-white">
              你好，{displayName}
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
              一站管理您的 AI 会员卡密、共享座位实时账密、售后工单进度与推广返佣提现，全部订单均享免费 1 对 1 远程环境配置支持。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/#catalog"
              className="group inline-flex h-10 items-center gap-2 rounded-full bg-[#09090b] px-5 text-xs font-bold text-white shadow-[0_14px_28px_-12px_rgba(9,9,11,0.5)] transition-all hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>选购 AI 会员 / 基建</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/remote-setup"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 text-xs font-semibold text-[#09090b] shadow-xs transition-colors hover:border-black/25 hover:bg-[#faf9f6] dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-100"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>免费 1v1 远程搭环境</span>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* 2. 4 Sculpted KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/user/orders"
          className="group rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_34px_-24px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">我的订单</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
            {orderCount}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
            <span>已完成 {completedOrderCount} 单</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] dark:text-white">
              查看订单
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/user/seats"
          className="group rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_34px_-24px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              生效中共享座位
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {activeSeatCount}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
            <span>实时密码秒同步</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] dark:text-white">
              管理与续费
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/user/affiliate"
          className="group rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_34px_-24px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">可提现佣金</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
            ¥{commissionBalance}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
            <span>满 ¥{minWithdrawAmount} 支付宝提现</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] dark:text-white">
              申请提现
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/user/affiliate"
          className="group rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_34px_-24px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              冻结佣金 / 下级
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-2xl font-extrabold text-[#09090b] dark:text-white">
              ¥{frozenAmount}
            </span>
            <span className="text-xs font-medium text-zinc-400">/ {referralCount} 人</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
            <span>开放工单 {openTicketCount} 条</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] dark:text-white">
              查看详情
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
        </Link>
      </div>

      {/* 3. Adaptive Workspace: Onboarding Launchpad (0 Orders) OR Live Orders & Seats Feed */}
      {recentOrders.length === 0 ? (
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                QUICK START CHECKLIST
              </p>
              <h2 className="mt-0.5 text-base font-extrabold text-[#09090b] dark:text-white">
                新会员 3 步极速上手指南
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void copy("promo", "WELCOME10")}
              className="inline-flex items-center gap-2 rounded-full border border-black/[0.1] bg-[#faf9f6] px-3.5 py-1.5 text-xs font-semibold text-[#09090b] transition-colors hover:border-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
            >
              <TicketPercent className="h-3.5 w-3.5 text-[#D97757]" />
              <span>新客 9 折优惠码：</span>
              <span className="font-mono font-extrabold">WELCOME10</span>
              {copiedKey === "promo" ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5 opacity-60" />
              )}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Link
              href="/#catalog"
              className="group flex flex-col justify-between rounded-2xl border border-black/[0.07] bg-[#faf9f6] p-4 transition-all hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-zinc-400">STEP 01</span>
                  <ShoppingBag className="h-4 w-4 text-[#09090b] dark:text-white" />
                </div>
                <p className="text-sm font-bold text-[#09090b] dark:text-white">
                  选购会员 / 住宅 IP / 官 Key
                </p>
                <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  覆盖 Codex (GPT-6.2 Astra)、Claude 5.5、Gemini 4、Grok 4.7、住宅 IP 与 New-API 额度。
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#09090b] dark:text-white">
                去逛商店
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              href="/faq"
              className="group flex flex-col justify-between rounded-2xl border border-black/[0.07] bg-[#faf9f6] p-4 transition-all hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-zinc-400">STEP 02</span>
                  <KeyRound className="h-4 w-4 text-[#09090b] dark:text-white" />
                </div>
                <p className="text-sm font-bold text-[#09090b] dark:text-white">
                  秒提卡密与 CLI 一键接入
                </p>
                <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  付款后自动留存在「我的订单」；配合接入工作台支持 macOS / Win 一键复制配置命令。
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#09090b] dark:text-white">
                查看接入指南
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>

            <Link
              href="/remote-setup"
              className="group flex flex-col justify-between rounded-2xl border border-black/15 bg-[#09090b] p-4 text-white transition-all hover:-translate-y-0.5 dark:border-white/15"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-zinc-400">STEP 03</span>
                  <MonitorSmartphone className="h-4 w-4 text-[#f5c396]" />
                </div>
                <p className="text-sm font-bold text-white">免费 1v1 远程装通环境</p>
                <p className="text-xs leading-relaxed text-zinc-400">
                  不想折腾 Node 环境、代理节点或 CLI 报错？扫码加工程师微信，10 分钟免费远程配好。
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-white">
                扫码预约远程
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Recent Orders Feed */}
          <Card className={`p-5 space-y-4 ${activeSeats.length > 0 ? "lg:col-span-7" : "lg:col-span-12"}`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">最近订单动态</h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  展示最近 {recentOrders.length} 笔订单履约记录
                </p>
              </div>
              <Link
                href="/user/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#09090b] hover:underline dark:text-white"
              >
                全部订单
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
              {recentOrders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#09090b] dark:text-white">
                        {o.orderNo}
                      </span>
                      <Badge
                        variant={
                          o.status === "COMPLETED"
                            ? "green"
                            : o.status === "REFUNDED" || o.status === "FAILED"
                              ? "danger"
                              : "orange"
                        }
                      >
                        {o.status}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-zinc-600 dark:text-zinc-300">
                      {o.productName} · {o.skuName}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-extrabold text-[#09090b] dark:text-white">
                      ¥{o.totalAmount}
                    </span>
                    <Link
                      href={`/orders/${o.orderNo}`}
                      className="rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 py-1.5 text-[11px] font-semibold text-[#09090b] hover:bg-[#09090b] hover:text-white transition-colors dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100"
                    >
                      查看详情
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Active Shared Seats Quick Snapshot */}
          {activeSeats.length > 0 && (
            <Card className="p-5 space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                    生效中共享账密
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">实时同步最新密码</p>
                </div>
                <Link
                  href="/user/seats"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#09090b] hover:underline dark:text-white"
                >
                  全部座位
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="space-y-3">
                {activeSeats.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-[#0b0d13] p-4 font-mono text-xs text-zinc-100 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span className="font-sans font-semibold text-white truncate">
                        {s.productName}
                      </span>
                      <span>到期 {s.endAtLabel}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-zinc-300">{s.username}</span>
                      <button
                        type="button"
                        onClick={() => void copy(`u-${s.id}`, s.username)}
                        className="shrink-0 text-zinc-400 hover:text-white cursor-pointer"
                        title="复制账号"
                      >
                        {copiedKey === `u-${s.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#24D1A5]">{s.password}</span>
                      <button
                        type="button"
                        onClick={() => void copy(`p-${s.id}`, s.password)}
                        className="shrink-0 text-zinc-400 hover:text-white cursor-pointer"
                        title="复制密码"
                      >
                        {copiedKey === `p-${s.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* 4. Bottom 12-Col Bento: Instant Affiliate Share + Documentation & Support */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-6 space-y-4 lg:col-span-7 bg-gradient-to-br from-white via-[#fbfaf7] to-[#f4f1ea] dark:from-[#12151e] dark:via-[#0f1119] dark:to-[#0a0c12]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.07] dark:text-zinc-100">
              <Share2 className="h-3 w-3 text-[#D97757]" />
              专属推广链接 · 每单返 {effectiveRatePct}%
            </span>
            <Link
              href="/user/affiliate"
              className="text-xs font-semibold text-[#09090b] hover:underline dark:text-white"
            >
              进入返佣与提现中心 →
            </Link>
          </div>
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            分享下方专属推广链接，好友访问即自动记录 30 天归因 Cookie，下单完成并过售后期后可直接满 ¥{minWithdrawAmount} 提现到支付宝。
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1 truncate rounded-xl border border-black/[0.09] bg-white px-3.5 py-2.5 font-mono text-xs text-[#09090b] dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100">
              {shareUrl}
            </div>
            <button
              type="button"
              onClick={() => void copy("shareUrl", shareUrl)}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#09090b] px-4 text-xs font-bold text-white transition-colors hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-[#09090b]"
            >
              {copiedKey === "shareUrl" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
                  已复制推广链接
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  一键复制推广链接
                </>
              )}
            </button>
          </div>
        </Card>

        <Card className="p-6 space-y-3 lg:col-span-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-zinc-400 font-mono">
            SHORTCUTS & SUPPORT
          </p>
          <div className="space-y-2">
            <Link
              href="/faq"
              className="flex items-center justify-between rounded-xl border border-black/[0.07] bg-[#faf9f6] px-3.5 py-2.5 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-zinc-500" />
                CLI / IDE 接入文档与常见问题
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
            <Link
              href="/tickets/new"
              className="flex items-center justify-between rounded-xl border border-black/[0.07] bg-[#faf9f6] px-3.5 py-2.5 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100"
            >
              <span className="flex items-center gap-2">
                <MessageSquare className="h-3.5 w-3.5 text-zinc-500" />
                提交售后工单（平均 15 分钟响应）
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
            <Link
              href="/user/settings"
              className="flex items-center justify-between rounded-xl border border-black/[0.07] bg-[#faf9f6] px-3.5 py-2.5 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100"
            >
              <span className="flex items-center gap-2">
                <Settings className="h-3.5 w-3.5 text-zinc-500" />
                修改昵称与登录安全密码
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
