"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Link2,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShoppingCart,
  Store,
  X,
  XCircle,
} from "lucide-react";
import { formatSkuStockBadge, resolveSkuSource } from "@/lib/supplier-sources";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface AdminOrderItem {
  id: string;
  orderNo: string;
  deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
  quantity: number;
  totalAmount: string;
  payChannel: string;
  status: string;
  needsAttention: boolean;
  guestEmail: string | null;
  formData: Record<string, string> | null;
  productSnapshot?: Record<string, unknown> | null;
  deliveryContent: string | null;
  receipt: string | null;
  createdAt: string;
  user: { email: string; nickname?: string | null } | null;
  agent: { email: string; affCode: string } | null;
  sku?: {
    id?: string;
    name: string;
    product?: {
      name: string;
      slug: string;
      supplierConfig?: Record<string, unknown> | null;
    } | null;
  } | null;
}

const STATUS_TABS = [
  { key: "", label: "全部" },
  { key: "PROCESSING", label: "待处理" },
  { key: "COMPLETED", label: "已完成" },
  { key: "PAID", label: "已支付" },
  { key: "PENDING", label: "待支付" },
  { key: "FAILED", label: "异常失败" },
  { key: "REFUNDED", label: "已退款" },
] as const;

const DELIVERY_TABS = [
  { key: "", label: "全部交付" },
  { key: "CARD", label: "卡密" },
  { key: "MANUAL", label: "代充" },
  { key: "SHARED", label: "拼车" },
  { key: "NEWAPI", label: "API 码" },
] as const;

const STATUS_META: Record<string, { label: string; variant: "default" | "green" | "orange" | "danger" }> = {
  COMPLETED: { label: "已完成", variant: "green" },
  PAID: { label: "已支付", variant: "green" },
  PROCESSING: { label: "待处理", variant: "orange" },
  PENDING: { label: "待支付", variant: "default" },
  FAILED: { label: "失败", variant: "danger" },
  REFUNDED: { label: "已退款", variant: "danger" },
  EXPIRED: { label: "已超时", variant: "default" },
  CANCELLED: { label: "已取消", variant: "default" },
};

const QUICK_RECEIPTS = [
  "官方渠道已成功代充开通，请刷新账号查收",
  "会员已激活生效，建议修改密码并开启两步验证",
  "已完成开通，如需免费 1v1 远程搭环境请扫码预约",
];

export default function AdminOrdersPage() {
  const [items, setItems] = React.useState<AdminOrderItem[]>([]);
  const [status, setStatus] = React.useState("");
  const [deliveryType, setDeliveryType] = React.useState("");
  const [onlyAttention, setOnlyAttention] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [role, setRole] = React.useState<"STAFF" | "ADMIN">("STAFF");
  const [loading, setLoading] = React.useState(false);

  const [activeOrderId, setActiveOrderId] = React.useState<string | null>(null);
  const [receiptInput, setReceiptInput] = React.useState("");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function flash(msg: string, isErr = false) {
    if (isErr) {
      setError(msg);
      setNotice("");
    } else {
      setNotice(msg);
      setError("");
      setTimeout(() => setNotice((prev) => (prev === msg ? "" : prev)), 3200);
    }
  }

  const reload = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (deliveryType) params.set("deliveryType", deliveryType);
      if (onlyAttention) params.set("needsAttention", "true");
      if (q.trim()) params.set("q", q.trim());

      const [oRes, meRes] = await Promise.all([
        fetch(`/api/admin/orders?${params.toString()}`),
        fetch("/api/auth/me"),
      ]);
      if (oRes.ok) {
        const d = await oRes.json();
        setItems(d.items);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.role === "ADMIN") setRole("ADMIN");
      }
    } finally {
      setLoading(false);
    }
  }, [status, deliveryType, onlyAttention, q]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (deliveryType) params.set("deliveryType", deliveryType);
    if (onlyAttention) params.set("needsAttention", "true");
    if (q.trim()) params.set("q", q.trim());

    Promise.all([
      fetch(`/api/admin/orders?${params.toString()}`),
      fetch("/api/auth/me"),
    ]).then(async ([oRes, meRes]) => {
      if (!active) return;
      if (oRes.ok) {
        const d = await oRes.json();
        setItems(d.items);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user?.role === "ADMIN") setRole("ADMIN");
      }
    });
    return () => {
      active = false;
    };
  }, [status, deliveryType, onlyAttention, q]);

  const activeOrder = items.find((o) => o.id === activeOrderId) ?? null;

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1500);
    } catch {
      // ignore
    }
  }

  async function confirmPaid(id: string, orderNo: string, payAmount: string) {
    if (
      !window.confirm(
        `确认已收到订单 ${orderNo} 的款项 ¥${payAmount} 吗？确认后将立即自动发卡或流转到待代充状态。`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/orders/${id}/confirm-paid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "后台核对经营码到账确认" }),
    });
    const d = await res.json();
    if (!res.ok) return flash(d.error || "确认收款失败", true);
    flash(`订单 ${orderNo} 已确认收款（¥${payAmount}）`);
    void reload();
  }

  async function completeManual(id: string) {
    const receipt = receiptInput.trim();
    if (!receipt) return flash("请先填写或点选开通回执内容", true);
    const res = await fetch(`/api/admin/orders/${id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receipt }),
    });
    const d = await res.json();
    if (!res.ok) return flash(d.error || "操作失败", true);
    setReceiptInput("");
    flash("代充订单已标记完成，并向买家发送回执邮件");
    void reload();
  }

  async function markFail(id: string) {
    if (!window.confirm("确定将该订单标记为失败吗？")) return;
    const res = await fetch(`/api/admin/orders/${id}/fail`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "客服标记失败" }),
    });
    if (res.ok) {
      flash("已标记为失败状态");
      void reload();
    }
  }

  async function refund(id: string, orderNo: string) {
    if (!window.confirm(`确定对订单 ${orderNo} 执行退款吗？将自动回收座位并冲正对应推广佣金。`)) {
      return;
    }
    const res = await fetch(`/api/admin/orders/${id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "后台退款处理" }),
    });
    const d = await res.json();
    if (!res.ok) return flash(d.error || "退款失败", true);
    flash(`订单 ${orderNo} 已完成退款与佣金冲正`);
    void reload();
  }

  async function resendEmail(id: string) {
    const res = await fetch(`/api/admin/orders/${id}/resend-email`, { method: "POST" });
    if (res.ok) flash("发货通知邮件已重新推送至买家邮箱");
    else flash("重发邮件失败，请检查 SMTP 配置", true);
  }

  function exportCsv() {
    const header = ["订单号", "商品", "规格", "交付方式", "数量", "金额", "状态", "买家邮箱", "代理", "下单时间"];
    const rows = items.map((o) => [
      o.orderNo,
      o.sku?.product?.name ?? "-",
      o.sku?.name ?? "-",
      o.deliveryType,
      String(o.quantity),
      o.totalAmount,
      o.status,
      o.user?.email || o.guestEmail || "-",
      o.agent?.email || "-",
      o.createdAt.slice(0, 19).replace("T", " "),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const paidRevenue = items
    .filter((o) => ["PAID", "PROCESSING", "COMPLETED"].includes(o.status))
    .reduce((acc, o) => acc + Number(o.totalAmount), 0);
  const pendingManualCount = items.filter(
    (o) => o.deliveryType === "MANUAL" && ["PAID", "PROCESSING"].includes(o.status)
  ).length;
  const attentionCount = items.filter((o) => o.needsAttention).length;

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">订单履约中心</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            集中筛选、查阅代充表单、一键回传开通回执、重发邮件与安全退款冲正。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            导出 CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => void reload()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新
          </Button>
        </div>
      </div>

      {/* 4 Compact Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">当前筛选订单</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{items.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">筛选有效成交额</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{paidRevenue.toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">待处理代充</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            {pendingManualCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">异常需关注</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-extrabold tabular-nums ${
              attentionCount > 0 ? "text-red-600 dark:text-red-400" : ""
            }`}
          >
            {attentionCount}
          </p>
        </Card>
      </div>

      {/* Toast Feedback */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Multi-Dimensional Filter Dock */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatus(t.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  status === t.key
                    ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                    : "text-zinc-500 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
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
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void reload();
              }}
              placeholder="搜索订单号或买家邮箱..."
              className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-2.5 text-xs dark:border-white/[0.07]">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              交付模式:
            </span>
            {DELIVERY_TABS.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDeliveryType(d.key)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  deliveryType === d.key
                    ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                    : "text-zinc-500 hover:bg-black/[0.05] dark:text-zinc-400"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlyAttention((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              onlyAttention
                ? "border-red-500 bg-red-500 text-white"
                : "border-black/[0.08] bg-[#faf9f6] text-zinc-600 hover:border-black/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            仅看异常告警
          </button>
        </div>
      </Card>

      {/* Structured Orders Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-5 py-3">订单号 & 时间</th>
                <th className="px-4 py-3">商品与规格</th>
                <th className="px-4 py-3">买家 / 代理</th>
                <th className="px-4 py-3">交付 & 状态</th>
                <th className="px-4 py-3 text-right">金额</th>
                <th className="px-5 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center text-zinc-400">
                    <ShoppingCart className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    暂无符合条件的订单
                  </td>
                </tr>
              ) : (
                items.map((o) => {
                  const st = STATUS_META[o.status] ?? {
                    label: o.status,
                    variant: "default" as const,
                  };
                  return (
                    <tr
                      key={o.id}
                      className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.025]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#09090b] dark:text-white">
                            {o.orderNo}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(o.orderNo, o.orderNo)}
                            title="复制订单号"
                            className="rounded p-1 text-zinc-400 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10"
                          >
                            {copiedKey === o.orderNo ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-zinc-400">
                          {o.createdAt.slice(0, 16).replace("T", " ")} · {o.payChannel}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#09090b] dark:text-zinc-100">
                          {o.sku?.product?.name ?? "AI 会员商品"}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {o.sku?.name ?? "-"} × {o.quantity}
                        </p>
                        {(() => {
                          const src = resolveSkuSource(o.sku?.product?.supplierConfig, o.sku?.id);
                          if (!src.url) return null;
                          const sb = src.stockStatus ? formatSkuStockBadge(src) : null;
                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer noopener"
                                title={[src.shopName, src.subVariant, src.note, src.url].filter(Boolean).join(" | ")}
                                className="inline-flex flex-wrap items-center gap-1 text-[10px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                              >
                                <Store className="h-3 w-3 shrink-0" />
                                去货源店铺拿货{src.shopName ? ` (${src.shopName})` : ""}
                                {src.subVariant ? ` · 选规格: ${src.subVariant}` : ""}
                                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                              </a>
                              {sb && (
                                <span
                                  title={sb.checkedTitle}
                                  className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    sb.tone === "green"
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                      : sb.tone === "red"
                                        ? "border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-300"
                                        : sb.tone === "amber"
                                          ? "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                                          : "border-black/10 bg-black/[0.04] text-zinc-500 dark:border-white/10 dark:text-zinc-400"
                                  }`}
                                >
                                  {sb.shortLabel}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-mono text-[11px] text-[#09090b] dark:text-zinc-200">
                          {o.user?.email || o.guestEmail || "-"}
                        </p>
                        {o.agent && (
                          <p className="mt-0.5 text-[10px] text-zinc-400">
                            代理: {o.agent.affCode}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">{o.deliveryType}</Badge>
                          <Badge variant={st.variant}>{st.label}</Badge>
                          {o.needsAttention && <Badge variant="danger">告警</Badge>}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-sm font-extrabold tabular-nums text-[#09090b] dark:text-white">
                        <p>¥{Number(o.totalAmount).toFixed(2)}</p>
                        {typeof o.productSnapshot?.qrPayAmount === "string" &&
                          (o.status === "PENDING" || o.status === "EXPIRED") &&
                          (o.payChannel === "alipay" || o.payChannel === "wxpay") && (
                            <span className="mt-0.5 inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              应收 ¥{o.productSnapshot.qrPayAmount}
                            </span>
                          )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(o.status === "PENDING" ||
                            ((o.payChannel === "alipay" || o.payChannel === "wxpay") &&
                              o.status === "EXPIRED")) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                const payAmt =
                                  typeof o.productSnapshot?.qrPayAmount === "string"
                                    ? o.productSnapshot.qrPayAmount
                                    : Number(o.totalAmount).toFixed(2);
                                void confirmPaid(o.id, o.orderNo, payAmt);
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                              确认收款
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={
                              o.deliveryType === "MANUAL" &&
                              ["PAID", "PROCESSING"].includes(o.status)
                                ? "default"
                                : "outline"
                            }
                            onClick={() => {
                              setActiveOrderId(o.id);
                              setReceiptInput(o.receipt ?? "");
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {o.deliveryType === "MANUAL" &&
                            ["PAID", "PROCESSING"].includes(o.status)
                              ? "处理代充"
                              : "详情 / 操作"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Slide-Over Order Inspection & Fulfillment Drawer */}
      <AnimatePresence>
        {activeOrder && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveOrderId(null)}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: 460 }}
              animate={{ x: 0 }}
              exit={{ x: 460 }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-black/10 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0e1018]"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                    ORDER INSPECTOR
                  </p>
                  <h2 className="font-mono text-base font-extrabold">{activeOrder.orderNo}</h2>
                </div>
                <button
                  type="button"
                  aria-label="关闭详情抽屉"
                  onClick={() => setActiveOrderId(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] text-zinc-500 hover:bg-black/5 cursor-pointer dark:border-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
                {/* Summary Box */}
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-black/[0.07] bg-[#faf9f6] p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <div>
                    <p className="text-[10px] text-zinc-400">商品与规格</p>
                    <p className="mt-0.5 font-bold text-[#09090b] dark:text-white">
                      {activeOrder.sku?.product?.name ?? "-"}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {activeOrder.sku?.name} × {activeOrder.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-400">实付金额</p>
                    <p className="mt-0.5 font-mono text-xl font-extrabold text-[#09090b] dark:text-white">
                      ¥{Number(activeOrder.totalAmount).toFixed(2)}
                    </p>
                    {typeof activeOrder.productSnapshot?.qrPayAmount === "string" &&
                      (activeOrder.payChannel === "alipay" || activeOrder.payChannel === "wxpay") && (
                        <p className="mt-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          应收码款 ¥{activeOrder.productSnapshot.qrPayAmount}
                        </p>
                      )}
                    <div className="mt-1 flex justify-end gap-1">
                      <Badge variant="outline">{activeOrder.deliveryType}</Badge>
                      <Badge
                        variant={
                          STATUS_META[activeOrder.status]?.variant ?? "default"
                        }
                      >
                        {STATUS_META[activeOrder.status]?.label ?? activeOrder.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Buyer & Agent Metadata */}
                <div className="space-y-2 rounded-2xl border border-black/[0.07] p-4 dark:border-white/[0.08]">
                  <p className="font-bold text-[#09090b] dark:text-white">买家与归因信息</p>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">买家邮箱</span>
                    <span className="font-mono font-semibold">
                      {activeOrder.user?.email || activeOrder.guestEmail || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">支付渠道</span>
                    <span className="font-mono">{activeOrder.payChannel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">推广代理</span>
                    <span className="font-mono">
                      {activeOrder.agent
                        ? `${activeOrder.agent.email} (${activeOrder.agent.affCode})`
                        : "自然流量"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">下单时间</span>
                    <span className="font-mono">
                      {activeOrder.createdAt.slice(0, 19).replace("T", " ")}
                    </span>
                  </div>
                </div>

                {/* Structured FormData (No raw JSON dump!) */}
                {activeOrder.formData && Object.keys(activeOrder.formData).length > 0 && (
                  <div className="space-y-2.5 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                    <p className="font-bold text-[#09090b] dark:text-white">买家提交的代充资料</p>
                    {Object.entries(activeOrder.formData).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.05] bg-white px-3 py-2 dark:border-white/[0.06] dark:bg-white/[0.04]"
                      >
                        <span className="text-zinc-500">{k}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#09090b] dark:text-white">
                            {String(v)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(`fd-${k}`, String(v))}
                            className="rounded p-1 text-zinc-400 hover:text-[#09090b] cursor-pointer"
                          >
                            {copiedKey === `fd-${k}` ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Delivery Content / Card Keys */}
                {activeOrder.deliveryContent && (
                  <div className="space-y-2 rounded-2xl border border-black/[0.08] p-4 dark:border-white/[0.08]">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#09090b] dark:text-white">发货凭证 / 卡密</p>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText("delivery", activeOrder.deliveryContent ?? "")
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-[#09090b] cursor-pointer"
                      >
                        {copiedKey === "delivery" ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        复制
                      </button>
                    </div>
                    <pre className="overflow-x-auto rounded-xl bg-[#0b0d13] p-3 font-mono text-[11px] text-zinc-100 whitespace-pre-wrap">
                      {activeOrder.deliveryContent}
                    </pre>
                  </div>
                )}

                {/* Existing Receipt */}
                {activeOrder.receipt && (
                  <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4 space-y-1">
                    <p className="font-bold text-emerald-700 dark:text-emerald-300">已回传开通回执</p>
                    <p className="text-zinc-700 dark:text-zinc-200">{activeOrder.receipt}</p>
                  </div>
                )}

                {/* Supplier Source Quick-Jump Card */}
                {(() => {
                  const activeOrderSource = resolveSkuSource(
                    activeOrder.sku?.product?.supplierConfig,
                    activeOrder.sku?.id
                  );
                  if (!activeOrderSource.url && !activeOrderSource.compareUrl) return null;
                  return (
                    <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                          <Store className="h-4 w-4" />
                          <span>货源店铺直达 · 去充值 / 拿货</span>
                        </div>
                        <Badge variant="outline">
                          {activeOrderSource.isExactSku ? "对应规格货源" : "商品默认货源"}
                        </Badge>
                      </div>

                      <div className="space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#09090b] dark:text-white">
                            {activeOrderSource.shopName || "已绑定货源店铺"}
                          </span>
                          {activeOrderSource.costPrice && (
                            <span className="rounded-full bg-white/80 px-2 py-0.5 font-mono font-bold text-emerald-700 dark:bg-white/10 dark:text-emerald-300">
                              参考进货价 ¥{activeOrderSource.costPrice}
                            </span>
                          )}
                          {activeOrderSource.subVariant && (
                            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
                              选规格：{activeOrderSource.subVariant}
                            </span>
                          )}
                          {activeOrderSource.stockStatus && (() => {
                            const sb = formatSkuStockBadge(activeOrderSource);
                            return (
                              <span
                                title={sb.checkedTitle}
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  sb.tone === "green"
                                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                    : sb.tone === "red"
                                      ? "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300"
                                      : sb.tone === "amber"
                                        ? "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                        : "border-black/10 bg-white/80 text-zinc-500 dark:border-white/10 dark:text-zinc-300"
                                }`}
                              >
                                {sb.label}
                              </span>
                            );
                          })()}
                        </div>
                        {activeOrderSource.note && (
                          <p className="text-zinc-600 dark:text-zinc-400">{activeOrderSource.note}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeOrderSource.url && (
                          <>
                            <a
                              href={activeOrderSource.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              前往对应店铺商品页去充值
                            </a>
                            <button
                              type="button"
                              onClick={() => void copyText("source-url", activeOrderSource.url!)}
                              className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.1] bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:border-black/25 cursor-pointer dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200"
                            >
                              {copiedKey === "source-url" ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  已复制链接
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  复制链接
                                </>
                              )}
                            </button>
                          </>
                        )}
                        {activeOrderSource.compareUrl && (
                          <a
                            href={activeOrderSource.compareUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.1] bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:border-black/25 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            缺货/涨价？去 AI价网挑备选店
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Manual Fulfillment Box */}
                {activeOrder.deliveryType === "MANUAL" &&
                  ["PAID", "PROCESSING", "FAILED"].includes(activeOrder.status) && (
                    <div className="space-y-3 rounded-2xl border border-[#09090b]/20 bg-[#faf9f6] p-4 dark:border-white/20 dark:bg-white/[0.04]">
                      <p className="font-bold text-[#09090b] dark:text-white">
                        完成代充并回传官方回执
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_RECEIPTS.map((tpl) => (
                          <button
                            key={tpl}
                            type="button"
                            onClick={() => setReceiptInput(tpl)}
                            className="rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[10px] font-medium text-zinc-600 hover:border-[#09090b] hover:text-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300"
                          >
                            {tpl.slice(0, 16)}...
                          </button>
                        ))}
                      </div>
                      <Input
                        placeholder="填写官方订阅回执单号或开通说明..."
                        value={receiptInput}
                        onChange={(e) => setReceiptInput(e.target.value)}
                      />
                      <Button className="w-full" onClick={() => completeManual(activeOrder.id)}>
                        <Send className="h-3.5 w-3.5" />
                        标记代充完成并邮件通知买家
                      </Button>
                    </div>
                  )}
              </div>

              {/* Drawer Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] bg-[#faf9f6] px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="flex flex-wrap gap-2">
                  {(activeOrder.status === "PENDING" ||
                    ((activeOrder.payChannel === "alipay" || activeOrder.payChannel === "wxpay") &&
                      activeOrder.status === "EXPIRED")) && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const payAmt =
                          typeof activeOrder.productSnapshot?.qrPayAmount === "string"
                            ? activeOrder.productSnapshot.qrPayAmount
                            : Number(activeOrder.totalAmount).toFixed(2);
                        void confirmPaid(activeOrder.id, activeOrder.orderNo, payAmt);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      确认已收款（自动发卡/进入代充）
                    </Button>
                  )}
                  {activeOrder.status === "COMPLETED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => resendEmail(activeOrder.id)}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      重发发货邮件
                    </Button>
                  )}
                  {["PAID", "PROCESSING"].includes(activeOrder.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markFail(activeOrder.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      标记失败
                    </Button>
                  )}
                </div>

                {role === "ADMIN" &&
                  ["PAID", "PROCESSING", "COMPLETED", "FAILED"].includes(activeOrder.status) && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => refund(activeOrder.id, activeOrder.orderNo)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      退款并冲正
                    </Button>
                  )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
