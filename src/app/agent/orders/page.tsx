"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ShoppingCart } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

interface AgentOrderRow {
  id: string;
  orderNo: string;
  productName: string;
  skuName: string;
  quantity: number;
  totalAmount: number;
  status: string;
  orderPricingMode: string;
  isOwnSelfOrder: boolean;
  buyerDisplay: string;
  myCommission: {
    amount: number;
    tier: string;
    status: string;
    note: string | null;
  } | null;
  createdAt: string;
  paidAt: string | null;
}

const STATUS_MAP: Record<string, { label: string; variant: "default" | "orange" | "green" | "outline" | "danger" }> = {
  PENDING: { label: "待支付", variant: "outline" },
  PAID: { label: "已付款", variant: "orange" },
  PROCESSING: { label: "履约中", variant: "orange" },
  COMPLETED: { label: "已完成", variant: "green" },
  REFUNDED: { label: "已退款", variant: "danger" },
  CANCELLED: { label: "已取消", variant: "danger" },
};

export default function AgentOrdersPage() {
  const [role, setRole] = React.useState<"AGENT" | "SUPER_AGENT">("AGENT");
  const [scope, setScope] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [orders, setOrders] = React.useState<AgentOrderRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.role === "SUPER_AGENT") setRole("SUPER_AGENT");
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/agent/orders?scope=${encodeURIComponent(scope)}&page=${page}&pageSize=20`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.orders)) {
          setOrders(d.orders);
          setTotal(d.total ?? 0);
        }
      })
      .finally(() => setLoading(false));
  }, [scope, page]);

  const totalPages = Math.max(1, Math.ceil(total / 20));
  const tabs = [
    { key: "all", label: "全部业绩订单" },
    { key: "self", label: "我的自购拿货" },
    { key: "referral", label: "我的直推零售" },
    ...(role === "SUPER_AGENT" ? [{ key: "team", label: "下级子代理团队单" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">代理业绩订单明细</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            仅展示与您代理账户或直属团队相关的订单与分润数据，买家邮箱已自动脱敏保护。
          </p>
        </div>
        <Badge variant="outline">
          <ShoppingCart className="h-3 w-3" />共 {total} 条记录
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-black/[0.08] bg-white p-2 dark:border-white/10 dark:bg-[#10121a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setScope(t.key);
              setPage(1);
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              scope === t.key
                ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <th className="px-5 py-3">订单号 / 商品</th>
                <th className="px-4 py-3">交易模式</th>
                <th className="px-4 py-3">下单客户</th>
                <th className="px-4 py-3">实付金额</th>
                <th className="px-4 py-3">我的分润</th>
                <th className="px-4 py-3">订单状态</th>
                <th className="px-5 py-3 text-right">下单时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-zinc-400">
                    正在加载订单...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-zinc-400">
                    当前筛选下暂无订单记录
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const st = STATUS_MAP[o.status] ?? { label: o.status, variant: "outline" as const };
                  return (
                    <tr key={o.id} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <p className="font-mono font-bold">{o.orderNo}</p>
                        <p className="text-[11px] text-zinc-500">
                          {o.productName} · {o.skuName} × {o.quantity}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={o.orderPricingMode === "AGENT_SELF" ? "orange" : "default"}>
                          {o.isOwnSelfOrder
                            ? "本人自购拿货"
                            : o.orderPricingMode === "AGENT_SELF"
                              ? "子代理采购单"
                              : "推广零售单"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">{o.buyerDisplay}</td>
                      <td className="px-4 py-3 font-mono font-bold">¥{o.totalAmount.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        {o.myCommission ? (
                          <div>
                            <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                              +¥{o.myCommission.amount.toFixed(2)}
                            </span>
                            <p className="text-[10px] text-zinc-400">
                              {o.myCommission.tier === "TEAM_SPREAD" ? "团队差价" : "直推佣金"} ·{" "}
                              {o.myCommission.status === "AVAILABLE"
                                ? "已解冻"
                                : o.myCommission.status === "CANCELLED"
                                  ? "已冲正"
                                  : "冻结中"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[11px] text-zinc-400">
                        {o.createdAt.slice(0, 16).replace("T", " ")}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-black/[0.06] px-5 py-3 dark:border-white/[0.08]">
            <span className="text-xs text-zinc-500">
              第 {page} / {totalPages} 页
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
