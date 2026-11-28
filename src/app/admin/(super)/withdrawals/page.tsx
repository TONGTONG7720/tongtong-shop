"use client";

import * as React from "react";
import { Check, CheckCircle2, Copy, Search, Wallet, X, XCircle } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface WithdrawalItem {
  id: string;
  amount: string;
  alipayAccount: string;
  realName: string;
  status: "PENDING" | "PAID" | "REJECTED";
  adminNote: string | null;
  createdAt: string;
  user: { email: string };
}

export default function AdminWithdrawalsPage() {
  const [items, setItems] = React.useState<WithdrawalItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function flash(msg: string, isErr = false) {
    if (isErr) {
      setError(msg);
      setNotice("");
    } else {
      setNotice(msg);
      setError("");
      setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 3000);
    }
  }

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/admin/withdrawals");
    const d = await res.json();
    if (res.ok) setItems(d.items);
    else setError(d.error || "无权访问");
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/withdrawals")
      .then(async (r) => ({ ok: r.ok, d: await r.json() }))
      .then(({ ok, d }) => {
        if (!active) return;
        if (ok) setItems(d.items);
        else setError(d.error || "无权访问");
      });
    return () => {
      active = false;
    };
  }, []);

  async function process(w: WithdrawalItem, action: "APPROVE" | "REJECT") {
    const tip =
      action === "APPROVE"
        ? `确认已向支付宝 ${w.alipayAccount}（${w.realName}）打款 ¥${w.amount} 吗？`
        : `确定驳回此提现并将 ¥${w.amount} 自动退回代理余额吗？`;
    if (!window.confirm(tip)) return;

    const res = await fetch(`/api/admin/withdrawals/${w.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, adminNote: notes[w.id] || undefined }),
    });
    if (!res.ok) {
      const d = await res.json();
      return flash(d.error || "处理失败", true);
    }
    flash(action === "APPROVE" ? "已标记打款通过" : "已驳回并原路退回余额");
    void reload();
  }

  async function copyAlipay(w: WithdrawalItem) {
    try {
      await navigator.clipboard.writeText(`${w.alipayAccount} ${w.realName}`);
      setCopiedId(w.id);
      setTimeout(() => setCopiedId((p) => (p === w.id ? null : p)), 1500);
    } catch {
      // ignore
    }
  }

  const pendingItems = items.filter((w) => w.status === "PENDING");
  const pendingSum = pendingItems.reduce((s, w) => s + Number(w.amount), 0);
  const paidSum = items
    .filter((w) => w.status === "PAID")
    .reduce((s, w) => s + Number(w.amount), 0);

  const filtered = items.filter((w) => {
    if (statusFilter !== "all" && w.status !== statusFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      w.user.email.toLowerCase().includes(q) ||
      w.alipayAccount.toLowerCase().includes(q) ||
      w.realName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">代理提现审核台</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          支持一键复制代理支付宝账号与实名进行核对转账，驳回后余额原子级自动退回。
        </p>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">待审核笔数</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            {pendingItems.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">待打款总额</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{pendingSum.toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">累计已打款</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            ¥{paidSum.toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">已驳回笔数</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            {items.filter((w) => w.status === "REJECTED").length}
          </p>
        </Card>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "PENDING", label: `待审核 (${pendingItems.length})` },
              { key: "PAID", label: "已打款" },
              { key: "REJECTED", label: "已驳回" },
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
            placeholder="搜索代理邮箱、支付宝或姓名..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Withdrawal Cards */}
      {filtered.length === 0 ? (
        <Card className="py-14 text-center text-xs text-zinc-400 space-y-2">
          <Wallet className="mx-auto h-7 w-7 opacity-40" />
          <p>暂无符合条件的提现申请</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((w) => (
            <Card key={w.id} className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xl font-extrabold tabular-nums">
                    ¥{Number(w.amount).toFixed(2)}
                  </span>
                  <Badge
                    variant={
                      w.status === "PAID"
                        ? "green"
                        : w.status === "REJECTED"
                          ? "danger"
                          : "orange"
                    }
                  >
                    {w.status === "PAID" ? "已打款" : w.status === "REJECTED" ? "已驳回" : "待审核"}
                  </Badge>
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {w.user.email}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-zinc-500">
                  <span>
                    支付宝：<strong className="font-mono text-[#09090b] dark:text-white">{w.alipayAccount}</strong>
                  </span>
                  <span>·</span>
                  <span>实名：{w.realName}</span>
                  <button
                    type="button"
                    onClick={() => void copyAlipay(w)}
                    className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-[#faf9f6] px-2 py-0.5 text-[10px] font-semibold text-[#09090b] hover:border-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  >
                    {copiedId === w.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        已复制收款信息
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        复制收款信息
                      </>
                    )}
                  </button>
                  <span>· 申请于 {w.createdAt.slice(0, 16).replace("T", " ")}</span>
                </div>

                {w.adminNote && (
                  <p className="text-[11px] text-zinc-500">处理备注：{w.adminNote}</p>
                )}
              </div>

              {w.status === "PENDING" && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-48 h-9 text-xs"
                    placeholder="填写打款流水号或驳回原因"
                    value={notes[w.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [w.id]: e.target.value }))}
                  />
                  <Button size="sm" onClick={() => void process(w, "APPROVE")}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    确认已打款
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => void process(w, "REJECT")}>
                    <XCircle className="h-3.5 w-3.5" />
                    驳回退回
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
