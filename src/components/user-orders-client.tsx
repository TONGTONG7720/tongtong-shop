"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  KeyRound,
  MessageSquare,
  QrCode,
  Search,
  ShoppingBag,
  TicketPercent,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge, Card } from "@/components/ui/primitives";

export interface UserOrderItem {
  id: string;
  orderNo: string;
  productName: string;
  skuName: string;
  deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
  quantity: number;
  totalAmount: string;
  discountAmount: string;
  payChannel: string;
  status: string;
  deliveryContent: string | null;
  receipt: string | null;
  createdAtLabel: string;
}

const DELIVERY_META: Record<string, string> = {
  CARD: "卡密秒发",
  MANUAL: "官方代充",
  SHARED: "共享席位",
  NEWAPI: "API 实时出码",
};

const STATUS_TABS = [
  { key: "all", label: "全部" },
  { key: "COMPLETED", label: "已完成" },
  { key: "PROCESSING", label: "待处理" },
  { key: "PENDING", label: "待支付" },
  { key: "REFUNDED", label: "已退款" },
] as const;

export function UserOrdersClient({ orders }: { orders: UserOrderItem[] }) {
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const completedCount = orders.filter((o) => o.status === "COMPLETED").length;
  const pendingCount = orders.filter((o) => ["PENDING", "PAID", "PROCESSING"].includes(o.status)).length;
  const spentTotal = orders
    .filter((o) => ["PAID", "PROCESSING", "COMPLETED"].includes(o.status))
    .reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const filtered = orders.filter((o) => {
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNo.toLowerCase().includes(q) ||
      o.productName.toLowerCase().includes(q) ||
      o.skuName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            我的订单与凭证库
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            所有历史订单卡密、API 兑换码与代充回执均长期加密保存，支持随时一键展开复制。
          </p>
        </div>
        <Link
          href="/#catalog"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#09090b] px-4 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090b]"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          选购新服务
        </Link>
      </div>

      {/* 4 Compact Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">全部订单</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{orders.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">已完成交付</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
            {completedCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">处理中 / 待支付</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{pendingCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">累计有效消费</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{spentTotal.toFixed(2)}
          </p>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === t.key
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : "text-zinc-500 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="搜索订单号或商品名称..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Orders List or Onboarding Empty State */}
      {filtered.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f2ec] text-[#09090b] dark:bg-white/10 dark:text-white">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#09090b] dark:text-white">
              {orders.length === 0 ? "您还没有下单记录" : "当前筛选条件下暂无订单"}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {orders.length === 0
                ? "使用新客专属 9 折码 WELCOME10 下单，即享卡密秒发与免费 1v1 远程搭环境服务。"
                : "可切换全部状态或清空搜索关键词查看。"}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void copyText("emptyPromo", "WELCOME10")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#faf9f6] px-4 text-xs font-semibold text-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
            >
              <TicketPercent className="h-3.5 w-3.5 text-[#D97757]" />
              {copiedKey === "emptyPromo" ? "已复制 WELCOME10" : "复制 9 折码 WELCOME10"}
            </button>
            <Link
              href="/#catalog"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#09090b] px-5 text-xs font-bold text-white dark:bg-white dark:text-[#09090b]"
            >
              前往选购会员
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((o) => {
            const hasInlineSecret = Boolean(o.deliveryContent || o.receipt);
            const expanded = Boolean(expandedIds[o.id]);
            const payHref =
              o.payChannel === "mock"
                ? `/pay/mock/${o.orderNo}`
                : o.payChannel.startsWith("usdt_")
                  ? `/pay/crypto/${o.orderNo}`
                  : `/api/pay/yipay/start/${o.orderNo}`;

            return (
              <Card key={o.id} className="p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#09090b] dark:text-white">
                        {o.orderNo}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText(`no-${o.id}`, o.orderNo)}
                        title="复制订单号"
                        className="rounded p-1 text-zinc-400 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10"
                      >
                        {copiedKey === `no-${o.id}` ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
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
                      <Badge variant="outline">{DELIVERY_META[o.deliveryType] ?? o.deliveryType}</Badge>
                    </div>

                    <p className="text-sm font-bold text-[#09090b] dark:text-zinc-100">
                      {o.productName} · {o.skuName}{" "}
                      <span className="font-mono text-xs font-normal text-zinc-500">
                        × {o.quantity}
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      下单时间：{o.createdAtLabel} · 渠道：{o.payChannel}
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-mono text-xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
                      ¥{o.totalAmount}
                    </p>
                    {Number(o.discountAmount) > 0 && (
                      <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                        已优惠 -¥{o.discountAmount}
                      </p>
                    )}
                  </div>
                </div>

                {/* Inline Expanded Key / Receipt Drawer */}
                {expanded && hasInlineSecret && (
                  <div className="space-y-2 rounded-2xl bg-[#0b0d13] p-4 text-xs text-zinc-100">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-300">
                        <KeyRound className="h-3.5 w-3.5 text-[#24D1A5]" />
                        交付凭证 / 卡密回执
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText("sec-" + o.id, o.deliveryContent || o.receipt || "")
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                      >
                        {copiedKey === `sec-${o.id}` ? (
                          <>
                            <Check className="h-3 w-3 text-[#24D1A5]" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            复制内容
                          </>
                        )}
                      </button>
                    </div>
                    {o.deliveryContent && (
                      <pre className="overflow-x-auto font-mono text-xs text-[#24D1A5] whitespace-pre-wrap leading-relaxed">
                        {o.deliveryContent}
                      </pre>
                    )}
                    {o.receipt && (
                      <p className="text-xs text-zinc-200 leading-relaxed">回执：{o.receipt}</p>
                    )}
                  </div>
                )}

                {/* Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-3 dark:border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-2">
                    {hasInlineSecret && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((p) => ({ ...p, [o.id]: !p[o.id] }))
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-xs font-semibold text-[#09090b] hover:border-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
                      >
                        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        {expanded ? "收起凭证" : "快速查看卡密 / 回执"}
                      </button>
                    )}
                    {o.status === "PENDING" && (
                      <a
                        href={payHref}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#09090b] px-3.5 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090b]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        立即前往支付
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/remote-setup?orderNo=${o.orderNo}`}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] px-2.5 text-[11px] font-semibold text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:text-zinc-300"
                    >
                      <QrCode className="h-3 w-3" />
                      免费搭环境
                    </Link>
                    <Link
                      href={`/tickets/new?orderNo=${o.orderNo}`}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] px-2.5 text-[11px] font-semibold text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:text-zinc-300"
                    >
                      <MessageSquare className="h-3 w-3" />
                      申请售后
                    </Link>
                    <Link
                      href={`/orders/${o.orderNo}`}
                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#09090b] px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090b]"
                    >
                      查看详情
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
