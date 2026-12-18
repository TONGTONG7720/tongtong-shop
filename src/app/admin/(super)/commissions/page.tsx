"use client";

import * as React from "react";
import { Coins, Download, Search } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";

interface CommissionItem {
  id: string;
  rate: string;
  amount: string;
  tier?: string;
  note?: string | null;
  status: "FROZEN" | "AVAILABLE" | "CANCELLED";
  unfreezeAt: string;
  agent: { email: string; affCode: string; role?: string; vipLevel?: number };
  order: { orderNo: string; totalAmount: string };
}

export default function AdminCommissionsPage() {
  const [items, setItems] = React.useState<CommissionItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/commissions")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setItems(d.items);
      });
  }, []);

  const filtered = items.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      c.order.orderNo.toLowerCase().includes(q) ||
      c.agent.email.toLowerCase().includes(q) ||
      c.agent.affCode.toLowerCase().includes(q)
    );
  });

  const sumBy = (st?: string) =>
    items
      .filter((c) => (!st ? c.status !== "CANCELLED" : c.status === st))
      .reduce((acc, c) => acc + Number(c.amount), 0);

  function exportCsv() {
    const header = ["订单号", "订单实付", "代理邮箱", "推广码", "返佣比例", "佣金金额", "状态", "解冻日期"];
    const rows = filtered.map((c) => [
      c.order.orderNo,
      c.order.totalAmount,
      c.agent.email,
      c.agent.affCode,
      `${(Number(c.rate) * 100).toFixed(1)}%`,
      c.amount,
      c.status,
      c.unfreezeAt.slice(0, 10),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((x) => `"${String(x).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `commissions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">分销佣金流水</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            实时追踪每一笔推广订单的返佣比例、7 天冻结周期、自动解冻与退款冲正记录。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" />
          导出流水 CSV
        </Button>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">有效佣金总计</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{sumBy().toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">冻结保障期 (FROZEN)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{sumBy("FROZEN").toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">已解冻可提现</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            ¥{sumBy("AVAILABLE").toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">退款冲正 (CANCELLED)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-zinc-400 tabular-nums">
            ¥{sumBy("CANCELLED").toFixed(2)}
          </p>
        </Card>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "FROZEN", label: "冻结中" },
              { key: "AVAILABLE", label: "已解冻" },
              { key: "CANCELLED", label: "已冲正" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === t.key
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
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
            placeholder="搜索订单号、代理邮箱或推广码..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-5 py-3">关联订单</th>
                <th className="px-4 py-3">归属代理</th>
                <th className="px-4 py-3">订单实付</th>
                <th className="px-4 py-3">返佣比例</th>
                <th className="px-4 py-3">解冻日期</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-5 py-3 text-right">佣金金额</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-400">
                    <Coins className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    暂无佣金流水记录
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3.5 font-mono font-bold text-[#09090b] dark:text-white">
                      {c.order.orderNo}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-medium">{c.agent.email}</p>
                        {(c.agent.role === "AGENT" || c.agent.role === "SUPER_AGENT") && (
                          <VipBadge level={c.agent.vipLevel ?? 1} size="xs" />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-zinc-400">{c.agent.affCode}</span>
                        {c.tier && (
                          <Badge variant={c.tier === "TEAM_SPREAD" ? "orange" : "outline"}>
                            {c.tier === "TEAM_SPREAD" ? "团队差价" : "直推返佣"}
                          </Badge>
                        )}
                      </div>
                      {c.note && <p className="mt-0.5 text-[10px] text-zinc-400">{c.note}</p>}
                    </td>
                    <td className="px-4 py-3.5 font-mono">¥{Number(c.order.totalAmount).toFixed(2)}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold">
                      {(Number(c.rate) * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 font-mono text-zinc-500">
                      {c.unfreezeAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          c.status === "AVAILABLE"
                            ? "green"
                            : c.status === "CANCELLED"
                              ? "danger"
                              : "orange"
                        }
                      >
                        {c.status === "AVAILABLE"
                          ? "已解冻"
                          : c.status === "CANCELLED"
                            ? "已冲正"
                            : "冻结中"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-extrabold tabular-nums text-[#09090b] dark:text-white">
                      ¥{Number(c.amount).toFixed(2)}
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
