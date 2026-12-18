"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Coins,
  Copy,
  Crown,
  Link2,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";
import type { VipProgressResult, VipTierConfig } from "@/lib/vip-tiers";

interface OverviewData {
  agent: {
    id: string;
    email: string;
    nickname: string | null;
    role: "AGENT" | "SUPER_AGENT";
    affCode: string;
    vipLevel: number;
    totalSalesVolume: number;
    commissionBalance: number;
    createdAt: string;
  };
  parentSuper: {
    id: string;
    nickname: string | null;
    affCode: string;
    vipLevel: number;
  } | null;
  vipProgress: VipProgressResult;
  vipTiers: VipTierConfig[];
  brandEnabled: boolean;
  shopName: string;
  links: {
    affLink: string;
    subInviteLink: string | null;
  };
  metrics: {
    availableCommission: number;
    frozenCommission: number;
    settledTotal: number;
    totalSalesVolume: number;
    subAgentCount: number;
    totalOrdersCount: number;
    referralOrdersCount: number;
    selfOrdersCount: number;
    minWithdrawAmount: number;
    baseFreezeDays: number;
  };
  chart14d: Array<{ date: string; gmv: number; commission: number; orders: number }>;
  recentCommissions: Array<{
    id: string;
    orderNo: string;
    productName: string;
    skuName: string;
    orderPricingMode: string;
    orderAmount: number;
    amount: number;
    rate: number;
    tier: string;
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}

export default function AgentOverviewPage() {
  const [data, setData] = React.useState<OverviewData | null>(null);
  const [error, setError] = React.useState("");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [showLadder, setShowLadder] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/agent/overview")
      .then(async (r) => ({ ok: r.ok, d: await r.json() }))
      .then(({ ok, d }) => {
        if (ok) setData(d);
        else setError(d.error || "加载代理数据失败");
      })
      .catch(() => setError("网络错误"));
  }, []);

  async function copyText(key: string, pathOrUrl: string) {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const text = pathOrUrl.startsWith("http") ? pathOrUrl : `${origin}${pathOrUrl}`;
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // ignore
    }
  }

  if (error) {
    return (
      <Card className="p-6 text-sm text-red-600 dark:text-red-400">
        {error}
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]" />
          ))}
        </div>
      </div>
    );
  }

  const { agent, vipProgress, vipTiers, metrics, chart14d, recentCommissions } = data;
  const maxChartVal = Math.max(1, ...chart14d.map((d) => d.gmv));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">代理运营总览</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            实时追踪成交业绩、VIP 动态等级进度、独立推广收益与下级网络表现。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/agent/pricing">
            <Button size="sm" variant="outline">
              调整代理定价
            </Button>
          </Link>
          <Link href="/agent/withdrawals">
            <Button size="sm">
              <Wallet className="h-3.5 w-3.5" />
              申请提现
            </Button>
          </Link>
        </div>
      </div>

      {/* VIP Dynamic Tier Banner */}
      <Card className="relative overflow-hidden border-black/[0.1] bg-gradient-to-br from-[#09090b] via-[#13151d] to-[#1a1612] p-6 text-white dark:border-white/15">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-30 blur-3xl"
          style={{ background: "radial-gradient(circle, #f59e0b, transparent 70%)" }}
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <VipBadge
                level={vipProgress.current.level}
                size="lg"
                showTitle
                customTitle={vipProgress.current.name}
              />
              {data.parentSuper && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] text-zinc-200">
                  上级超代: {data.parentSuper.nickname || data.parentSuper.affCode} (V{data.parentSuper.vipLevel})
                </span>
              )}
              {data.brandEnabled && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  独立店面已启用: {data.shopName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-zinc-300">
              <span className="rounded-lg bg-white/10 px-2.5 py-1">
                进货底价折让:{" "}
                <strong className="font-mono text-amber-300">
                  -{vipProgress.current.floorDiscountPercent}%
                </strong>
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-1">
                每单返利加成:{" "}
                <strong className="font-mono text-emerald-300">
                  +{vipProgress.current.commissionBonusPercent}%
                </strong>
              </span>
              <span className="rounded-lg bg-white/10 px-2.5 py-1">
                佣金冻结周期:{" "}
                <strong className="font-mono text-sky-300">
                  {vipProgress.current.freezeDays} 天
                </strong>
              </span>
            </div>
          </div>

          <div className="w-full max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">
                当前累计交易额:{" "}
                <strong className="font-mono text-white">
                  ¥{vipProgress.volume.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                </strong>
              </span>
              {vipProgress.next ? (
                <span className="font-mono text-amber-300">
                  距 V{vipProgress.next.level} ({vipProgress.next.name}) 还差 ¥
                  {vipProgress.remainingToNext.toLocaleString("zh-CN")}
                </span>
              ) : (
                <span className="font-mono font-bold text-amber-300">已达最高等级 V10</span>
              )}
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-[#D97757] to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(4, vipProgress.progressPercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>进度 {vipProgress.progressPercent}%</span>
              <button
                type="button"
                onClick={() => setShowLadder(!showLadder)}
                className="text-amber-300 hover:underline cursor-pointer"
              >
                {showLadder ? "收起 V1–V10 权益阶梯" : "查看全部 V1–V10 权益阶梯 →"}
              </button>
            </div>
          </div>
        </div>

        {showLadder && (
          <div className="mt-5 grid gap-2 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-5">
            {vipTiers.map((t) => {
              const active = t.level === vipProgress.current.level;
              return (
                <div
                  key={t.level}
                  className={`rounded-xl border p-2.5 text-xs ${
                    active
                      ? "border-amber-400/70 bg-white/10"
                      : "border-white/10 bg-white/[0.03] text-zinc-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <VipBadge level={t.level} size="xs" showTitle customTitle={t.name} />
                    {active && (
                      <span className="text-[10px] font-bold text-amber-300">当前</span>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-zinc-300">
                    门槛 ¥{t.minVolume.toLocaleString("zh-CN")}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    底价-{t.floorDiscountPercent}% · 返利+{t.commissionBonusPercent}% · {t.freezeDays}天解冻
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>累计合规成交额</span>
            <TrendingUp className="h-4 w-4 text-[#D97757]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            ¥{metrics.totalSalesVolume.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            直推 {metrics.referralOrdersCount} 单 · 自购 {metrics.selfOrdersCount} 单
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>可提现佣金余额</span>
            <Coins className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            ¥{metrics.availableCommission.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            满 ¥{metrics.minWithdrawAmount} 可随时申请支付宝提现
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>冻结保障中 (待解冻)</span>
            <Crown className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            ¥{metrics.frozenCommission.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            累计已解冻收益 ¥{metrics.settledTotal.toFixed(2)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>{agent.role === "SUPER_AGENT" ? "团队子代理 / 总订单" : "名下有效总订单"}</span>
            {agent.role === "SUPER_AGENT" ? (
              <Users className="h-4 w-4 text-sky-500" />
            ) : (
              <ShoppingCart className="h-4 w-4 text-sky-500" />
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            {agent.role === "SUPER_AGENT"
              ? `${metrics.subAgentCount} 人 / ${metrics.totalOrdersCount} 单`
              : `${metrics.totalOrdersCount} 单`}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            {agent.role === "SUPER_AGENT" ? "子代理拿货与推广均计入团队业绩" : "推广直推与自购均累积 VIP 交易额"}
          </p>
        </Card>
      </div>

      {/* Invite Links + 14d Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#D97757]" />
            <h2 className="text-sm font-extrabold">专属推广与招募链接</h2>
          </div>

          <div className="space-y-2 rounded-xl border border-black/[0.07] bg-[#faf9f6] p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
            <p className="text-xs font-bold">我的零售推广商店链接（带专属定价与白标）</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09090b]">
                {data.links.affLink}
              </code>
              <Button size="sm" variant="outline" onClick={() => void copyText("aff", data.links.affLink)}>
                {copiedKey === "aff" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === "aff" ? "已复制" : "复制"}
              </Button>
            </div>
          </div>

          {data.links.subInviteLink && (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3.5 dark:border-amber-400/25">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                <UserPlus className="h-3.5 w-3.5" />
                招募直属子代理链接（注册自动归属您的团队）
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg border border-amber-500/20 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09090b]">
                  {data.links.subInviteLink}
                </code>
                <Button
                  size="sm"
                  onClick={() => void copyText("subInvite", data.links.subInviteLink!)}
                >
                  {copiedKey === "subInvite" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "subInvite" ? "已复制" : "复制"}
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-black/[0.07] p-3 text-xs dark:border-white/10">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <Sparkles className="h-3.5 w-3.5 text-[#10A37F]" />
              想自定义店铺名称、公告和客服微信？
            </span>
            <Link href="/agent/branding" className="font-bold text-[#09090b] hover:underline dark:text-white">
              去配置 →
            </Link>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold">近 14 日成交与佣金趋势</h2>
              <p className="text-[11px] text-zinc-400">按已支付及完成订单统计</p>
            </div>
          </div>

          <div className="mt-5 flex h-44 items-end gap-1.5 sm:gap-2">
            {chart14d.map((d) => {
              const barPct = d.gmv > 0 ? Math.max(8, Math.round((d.gmv / maxChartVal) * 100)) : 4;
              return (
                <div
                  key={d.date}
                  className="group flex flex-1 flex-col items-center justify-end gap-1.5 h-full"
                  title={`${d.date}: 成交 ¥${d.gmv.toFixed(2)} | 佣金 ¥${d.commission.toFixed(2)} (${d.orders}单)`}
                >
                  <span className="hidden text-[9px] font-mono text-zinc-400 group-hover:block">
                    ¥{d.gmv.toFixed(0)}
                  </span>
                  <div className="flex w-full items-end justify-center h-32">
                    <div
                      className={`w-full max-w-[26px] rounded-t-md transition-all ${
                        d.gmv > 0
                          ? "bg-gradient-to-t from-[#09090b] to-[#D97757] dark:from-zinc-200 dark:to-amber-400"
                          : "bg-black/[0.06] dark:bg-white/[0.08]"
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-zinc-400">{d.date}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Recent Commissions */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5 dark:border-white/[0.08]">
          <h2 className="text-sm font-extrabold">最新分润明细</h2>
          <Link href="/agent/orders" className="text-xs font-semibold text-zinc-500 hover:text-[#09090b] dark:hover:text-white">
            查看全部订单 →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <th className="px-5 py-3">订单号 / 商品</th>
                <th className="px-4 py-3">分润类型</th>
                <th className="px-4 py-3">订单实付</th>
                <th className="px-4 py-3">我的分润</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-5 py-3 text-right">时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {recentCommissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-zinc-400">
                    暂无分润记录，复制推广链接开始赚取差价与 VIP 加成吧
                  </td>
                </tr>
              ) : (
                recentCommissions.map((c) => (
                  <tr key={c.id} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-mono font-bold">{c.orderNo}</p>
                      <p className="text-[11px] text-zinc-500 truncate max-w-[240px]">
                        {c.productName} · {c.skuName}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={c.tier === "TEAM_SPREAD" ? "orange" : "default"}>
                        {c.tier === "TEAM_SPREAD" ? "团队差价" : "直推返佣"}
                      </Badge>
                      {c.note && <p className="mt-1 text-[10px] text-zinc-400">{c.note}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">¥{c.orderAmount.toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      +¥{c.amount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          c.status === "AVAILABLE"
                            ? "green"
                            : c.status === "CANCELLED"
                              ? "danger"
                              : "outline"
                        }
                      >
                        {c.status === "AVAILABLE" ? "已解冻" : c.status === "CANCELLED" ? "已冲正" : "冻结中"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[11px] text-zinc-400">
                      {c.createdAt.slice(0, 16).replace("T", " ")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
