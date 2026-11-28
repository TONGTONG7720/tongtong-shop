"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, History, RefreshCw, Search } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

interface LogItem {
  id: string;
  action: string;
  target: string;
  detail: unknown;
  ip: string | null;
  createdAt: string;
  user: { email: string; role: string };
}

type LogGroup = "all" | "PRODUCT" | "ORDER" | "INVENTORY" | "SETTING" | "USER";

function matchesGroup(action: string, group: LogGroup): boolean {
  if (group === "all") return true;
  if (group === "PRODUCT") return /PRODUCT|SKU|CATEGORY|COUPON/.test(action);
  if (group === "ORDER") return /ORDER|TICKET/.test(action);
  if (group === "INVENTORY") return /CARD|SHARED/.test(action);
  if (group === "SETTING") return /SETTING|ANNOUNCEMENT|ARTICLE|QR/.test(action);
  if (group === "USER") return /USER|WITHDRAWAL/.test(action);
  return true;
}

export default function AdminLogsPage() {
  const [items, setItems] = React.useState<LogItem[]>([]);
  const [group, setGroup] = React.useState<LogGroup>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [loading, setLoading] = React.useState(false);

  const reload = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/logs");
      if (res.ok) {
        const d = await res.json();
        if (d.items) setItems(d.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/logs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.items) setItems(d.items);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = items.filter((log) => {
    if (!matchesGroup(log.action, group)) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.target.toLowerCase().includes(q) ||
      log.user.email.toLowerCase().includes(q) ||
      (log.ip ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">后台操作审计日志</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            完整记录每一次改价、退款、卡密导入、改密与系统设置变更，支持按模块检索与展开详情快照。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          刷新日志
        </Button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "PRODUCT", label: "商品与改价" },
              { key: "ORDER", label: "订单与工单" },
              { key: "INVENTORY", label: "卡密与账号池" },
              { key: "USER", label: "用户与提现" },
              { key: "SETTING", label: "配置与内容" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setGroup(t.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                group === t.key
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
            placeholder="搜索动作、目标 ID、操作人或 IP..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Audit Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-5 py-3">时间</th>
                <th className="px-4 py-3">动作类型</th>
                <th className="px-4 py-3">目标对象</th>
                <th className="px-4 py-3">操作人 & IP</th>
                <th className="px-5 py-3 text-right">变更快照</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-400">
                    <History className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    暂无审计日志记录
                  </td>
                </tr>
              ) : (
                filtered.map((log) => {
                  const hasDetail = Boolean(log.detail);
                  const open = Boolean(expanded[log.id]);
                  return (
                    <React.Fragment key={log.id}>
                      <tr className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                        <td className="px-5 py-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                          {log.createdAt.slice(0, 19).replace("T", " ")}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="default" className="font-mono text-[10px]">
                            {log.action}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#09090b] dark:text-zinc-100">
                          {log.target}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium">{log.user.email}</span>
                          <span className="ml-1.5 font-mono text-[10px] text-zinc-400">
                            ({log.user.role}) · {log.ip ?? "-"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {hasDetail ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpanded((p) => ({ ...p, [log.id]: !p[log.id] }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.04]"
                            >
                              {open ? "收起" : "查看"}
                              {open ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          ) : (
                            <span className="text-zinc-400">-</span>
                          )}
                        </td>
                      </tr>
                      {hasDetail && open && (
                        <tr className="bg-[#faf9f6] dark:bg-white/[0.02]">
                          <td colSpan={5} className="px-5 py-3">
                            <pre className="overflow-x-auto rounded-xl bg-[#0b0d13] p-3 font-mono text-[11px] text-zinc-200">
                              {JSON.stringify(log.detail, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
