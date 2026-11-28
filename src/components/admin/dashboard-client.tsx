"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { motion, useReducedMotion } from "motion/react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  KeyRound,
  MessageSquare,
  Package,
  QrCode,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";

interface RecentOrderRow {
  id: string;
  orderNo: string;
  productName: string;
  skuName: string;
  deliveryType: string;
  quantity: number;
  totalAmount: string;
  status: string;
  buyerEmail: string;
  createdAt: string;
}

interface DashboardData {
  todayRevenue: string;
  todayOrderCount: number;
  monthRevenue?: string;
  monthOrderCount?: number;
  pendingManualCount: number;
  attentionOrdersCount: number;
  pendingWithdrawalsCount: number;
  openTicketsCount?: number;
  totalUsersCount?: number;
  activeProductsCount?: number;
  frozenCommissionTotal: string;
  availableCommissionTotal: string;
  lowStockSkus: Array<{ id: string; name: string; stock: number }>;
  dailyChart: Array<{ date: string; revenue: number; orders: number }>;
  deliveryBreakdown?: Array<{ type: string; count: number; revenue: number }>;
  recentOrders?: RecentOrderRow[];
}

const DELIVERY_LABELS: Record<string, string> = {
  CARD: "卡密自动发货",
  MANUAL: "官方人工代充",
  SHARED: "共享拼车席位",
  NEWAPI: "API 实时出码",
};

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "green" | "orange" | "danger" }> = {
  COMPLETED: { label: "已完成", variant: "green" },
  PAID: { label: "已支付", variant: "green" },
  PROCESSING: { label: "处理中", variant: "orange" },
  PENDING: { label: "待支付", variant: "default" },
  REFUNDED: { label: "已退款", variant: "danger" },
  FAILED: { label: "失败", variant: "danger" },
  CANCELLED: { label: "已取消", variant: "default" },
};

const emptySubscribe = () => () => {};

export function DashboardClient() {
  const { resolvedTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = mounted ? resolvedTheme === "dark" : false;

  const [data, setData] = React.useState<DashboardData | null>(null);
  const [error, setError] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);
  const [range, setRange] = React.useState<"7d" | "30d">("30d");
  const [metric, setMetric] = React.useState<"revenue" | "orders">("revenue");

  const fetchDashboard = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/admin/dashboard");
      const d = await r.json();
      if (d.error) setError(d.error);
      else {
        setError("");
        setData(d);
      }
    } catch {
      setError("加载看板失败");
    } finally {
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(() => {
        if (active) setError("加载看板失败");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <Card className="p-8 text-center text-sm font-medium text-red-500">
        {error}
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]" />
      </div>
    );
  }

  const chartData =
    range === "7d" ? data.dailyChart.slice(-7) : data.dailyChart;
  const totalDeliveryCount = (data.deliveryBreakdown ?? []).reduce(
    (sum, item) => sum + item.count,
    0
  );
  const strokeColor = isDark ? "#ffffff" : "#09090b";
  const gridColor = isDark ? "rgba(255,255,255,0.07)" : "rgba(9,9,11,0.07)";
  const tickColor = isDark ? "#71717a" : "#71717a";

  return (
    <div className="space-y-6">
      {/* Executive Welcome & Quick Actions Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            EXECUTIVE ANALYTICS · 瞳瞳 SUPER SHOP
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] sm:text-3xl dark:text-white">
            运营数据看板
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            实时监控今日营收、自动化履约队列、卡密低库存预警与分销佣金池状态。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-zinc-800 dark:bg-white dark:text-[#09090b] dark:hover:bg-zinc-200"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            处理订单
          </Link>
          <Link
            href="/admin/cards"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 py-2 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100"
          >
            <KeyRound className="h-3.5 w-3.5" />
            补充卡密
          </Link>
          <Link
            href="/admin/settings?tab=remoteSetup"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 py-2 text-xs font-semibold text-[#09090b] transition-colors hover:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100"
          >
            <QrCode className="h-3.5 w-3.5" />
            上传微信二维码
          </Link>
          <button
            type="button"
            onClick={fetchDashboard}
            disabled={refreshing}
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-black/[0.1] bg-white text-zinc-600 transition-colors hover:border-black/25 hover:text-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-300"
            title="刷新看板"
            aria-label="刷新看板"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 4 Sculpted KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Today's Revenue (Featured Ceramic Card) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-2xl border border-black/[0.09] bg-gradient-to-br from-white via-[#fbfaf7] to-[#f2eee6] p-5 shadow-[0_18px_42px_-26px_rgba(9,9,11,0.18)] dark:border-white/12 dark:from-[#141722] dark:via-[#10121b] dark:to-[#0c0e15]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              今日销售额
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-3xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
              ¥{data.todayRevenue}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
            <span>今日成交 {data.todayOrderCount} 笔</span>
            <span className="font-mono font-semibold text-[#09090b] dark:text-zinc-200">
              30日 ¥{data.monthRevenue ?? data.todayRevenue}
            </span>
          </div>
        </motion.div>

        {/* KPI 2: Pending Manual & Attention */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          <Link
            href="/admin/orders"
            className="group block h-full rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_36px_-26px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                待处理代充 / 异常
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2.5 tabular-nums">
              <span className="font-mono text-3xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
                {data.pendingManualCount}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                  data.attentionOrdersCount > 0
                    ? "bg-red-500/12 text-red-600 dark:text-red-400"
                    : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                }`}
              >
                {data.attentionOrdersCount > 0 ? `${data.attentionOrdersCount} 条异常` : "0 异常"}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
              <span>开放工单：{data.openTicketsCount ?? 0} 条</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#09090b] dark:text-white">
                去处理
                <ArrowUpRight className="h-3 w-3" />
              </span>
            </div>
          </Link>
        </motion.div>

        {/* KPI 3: Pending Withdrawals & Store Scale */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <Link
            href="/admin/withdrawals"
            className="group block h-full rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_36px_-26px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                待审核提现
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2 tabular-nums">
              <span className="font-mono text-3xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
                {data.pendingWithdrawalsCount}
              </span>
              <span className="text-xs text-zinc-400">笔待打款</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" />
                用户 {data.totalUsersCount ?? "-"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Package className="h-3 w-3" />
                在售 {data.activeProductsCount ?? "-"}
              </span>
            </div>
          </Link>
        </motion.div>

        {/* KPI 4: Affiliate Commission Pool */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
        >
          <Link
            href="/admin/commissions"
            className="group block h-full rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_14px_36px_-26px_rgba(9,9,11,0.14)] transition-all hover:-translate-y-0.5 hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                推广佣金池
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f2ec] text-[#09090b] transition-colors group-hover:bg-[#09090b] group-hover:text-white dark:bg-white/10 dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#09090b]">
                <Coins className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5 tabular-nums">
              <span className="font-mono text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
                ¥{Number(data.frozenCommissionTotal).toFixed(2)}
              </span>
              <span className="text-[11px] text-zinc-400">冻结中</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[11px] text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
              <span>可提现余额</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                ¥{Number(data.availableCommissionTotal).toFixed(2)}
              </span>
            </div>
          </Link>
        </motion.div>
      </div>

      {/* Main 12-Col Analytics Row: Revenue AreaChart (8) + Breakdown & Low-Stock Alerts (4) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Interactive Revenue & Orders AreaChart */}
        <Card className="p-6 lg:col-span-8 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#09090b] dark:text-white">
                {range === "7d" ? "近 7 天" : "近 30 天"}
                {metric === "revenue" ? "销售额趋势" : "成交订单趋势"}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                周期累计成交 {data.monthOrderCount ?? data.todayOrderCount} 单 · 总营收 ¥
                {data.monthRevenue ?? data.todayRevenue}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border border-black/[0.08] bg-[#f7f6f2] p-0.5 text-[11px] font-semibold dark:border-white/10 dark:bg-white/[0.05]">
                {(
                  [
                    { id: "revenue", label: "营收 ¥" },
                    { id: "orders", label: "单量" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetric(m.id)}
                    className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                      metric === m.id
                        ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                        : "text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-full border border-black/[0.08] bg-[#f7f6f2] p-0.5 font-mono text-[11px] font-semibold dark:border-white/10 dark:bg-white/[0.05]">
                {(["7d", "30d"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`rounded-full px-2.5 py-1 uppercase transition-colors cursor-pointer ${
                      range === r
                        ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                        : "text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity={isDark ? 0.28 : 0.18} />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#121520" : "#09090b",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: "14px",
                    color: "#ffffff",
                    fontSize: "12px",
                    boxShadow: "0 16px 36px -12px rgba(0,0,0,0.45)",
                  }}
                  itemStyle={{ color: "#ffffff", fontWeight: 700 }}
                  labelStyle={{ color: "#a1a1aa", marginBottom: "4px", fontFamily: "monospace" }}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  name={metric === "revenue" ? "销售额 (¥)" : "成交单量"}
                  stroke={strokeColor}
                  strokeWidth={2.2}
                  fill="url(#adminChartFill)"
                  activeDot={{ r: 5, fill: strokeColor, strokeWidth: 2, stroke: isDark ? "#09090b" : "#ffffff" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Right 4 Cols: Delivery Mode Breakdown + Low Stock Alerts */}
        <div className="space-y-5 lg:col-span-4">
          {/* Delivery Mode Breakdown */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                近 30 天交付模式分布
              </h2>
              <span className="font-mono text-[10px] text-zinc-400">4 ENGINES</span>
            </div>
            <div className="space-y-3">
              {(data.deliveryBreakdown ?? []).map((row) => {
                const pct =
                  totalDeliveryCount > 0
                    ? Math.round((row.count / totalDeliveryCount) * 100)
                    : 0;
                return (
                  <div key={row.type} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {DELIVERY_LABELS[row.type] ?? row.type}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {row.count} 单 · ¥{row.revenue.toFixed(0)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#09090b] transition-all duration-500 dark:bg-white"
                        style={{ width: `${Math.max(pct, row.count > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Actionable Low Stock SKU Alert */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                低库存 SKU 预警
              </h2>
              <Link
                href="/admin/cards"
                className="text-[11px] font-semibold text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
              >
                卡密库 →
              </Link>
            </div>

            {data.lowStockSkus.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3.5 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>全部在售卡密库存充足，无需补货</span>
              </div>
            ) : (
              <div className="space-y-2">
                {data.lowStockSkus.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-red-500/20 bg-red-500/[0.05] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#09090b] dark:text-white">
                        {s.name}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400">
                        仅余 {s.stock} 张
                      </p>
                    </div>
                    <Link
                      href="/admin/cards"
                      className="shrink-0 rounded-full bg-[#09090b] px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090b]"
                    >
                      去补货
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Bottom Live Recent Orders Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
              <MessageSquare className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                最近成交与履约订单
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                实时展示最新 6 笔订单状态与买家信息
              </p>
            </div>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] bg-[#f7f6f2] px-3.5 py-1.5 text-xs font-semibold text-[#09090b] transition-colors hover:bg-[#09090b] hover:text-white dark:border-white/12 dark:bg-white/[0.05] dark:text-white dark:hover:bg-white dark:hover:text-[#09090b]"
          >
            管理全部订单
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-6 py-3">订单号</th>
                <th className="px-4 py-3">商品与规格</th>
                <th className="px-4 py-3">交付模式</th>
                <th className="px-4 py-3">买家邮箱</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-6 py-3 text-right">金额</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {(data.recentOrders ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-zinc-400">
                    暂无订单记录
                  </td>
                </tr>
              ) : (
                (data.recentOrders ?? []).map((order) => {
                  const statusMeta = STATUS_BADGE[order.status] ?? {
                    label: order.status,
                    variant: "default" as const,
                  };
                  return (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-6 py-3.5 font-mono font-semibold text-[#09090b] dark:text-zinc-100">
                        {order.orderNo}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#09090b] dark:text-zinc-100">
                          {order.productName}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {order.skuName} × {order.quantity}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="outline">
                          {DELIVERY_LABELS[order.deliveryType] ?? order.deliveryType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                        {order.buyerEmail}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-[#09090b] tabular-nums dark:text-white">
                        ¥{Number(order.totalAmount).toFixed(2)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
