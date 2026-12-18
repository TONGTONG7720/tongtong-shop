"use client";

import * as React from "react";
import { Check, Coins, Send, Wallet, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface WithdrawalItem {
  id: string;
  amount: number;
  alipayAccount: string;
  realName: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "PAID";
  adminNote: string | null;
  processedAt: string | null;
  createdAt: string;
}

interface WithdrawalsResponse {
  commissionBalance: number;
  minWithdrawAmount: number;
  withdrawals: WithdrawalItem[];
}

const STATUS_BADGE: Record<string, { label: string; variant: "default" | "orange" | "green" | "danger" }> = {
  PENDING: { label: "待审核", variant: "orange" },
  APPROVED: { label: "已受理打款中", variant: "default" },
  PAID: { label: "已打款", variant: "green" },
  REJECTED: { label: "已驳回退回", variant: "danger" },
};

export default function AgentWithdrawalsPage() {
  const [data, setData] = React.useState<WithdrawalsResponse | null>(null);
  const [amount, setAmount] = React.useState("");
  const [alipayAccount, setAlipayAccount] = React.useState("");
  const [realName, setRealName] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  async function reload() {
    const res = await fetch("/api/agent/withdrawals");
    const d = await res.json();
    if (res.ok) setData(d);
    else setError(d.error || "加载提现数据失败");
  }

  React.useEffect(() => {
    void reload();
  }, []);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/agent/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, alipayAccount, realName }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "提交失败", true);
      setAmount("");
      flash(`已成功提交 ¥${d.amount} 提现申请，等待平台财务打款`);
      void reload();
    } finally {
      setSubmitting(false);
    }
  }

  if (!data) {
    return <Card className="p-6 text-sm text-zinc-500">{error || "正在加载提现数据..."}</Card>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">代理佣金提现</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          所有已解冻差价与 VIP 返利汇入您的代理可提现余额，由平台超级管理员统一打款至支付宝。
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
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

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">当前可提现余额</span>
            <Coins className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="font-mono text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ¥{data.commissionBalance.toFixed(2)}
          </p>
          <p className="text-xs text-zinc-500">
            平台最低起提门槛：¥{data.minWithdrawAmount}。冻结中的订单佣金会在保障期结束后自动解冻并转入此余额。
          </p>
        </Card>

        <Card className="p-5 lg:col-span-8">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="h-4 w-4 text-[#D97757]" />
            <h2 className="text-sm font-extrabold">申请支付宝提现</h2>
          </div>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">提现金额 (元)</label>
              <Input
                type="number"
                step="0.01"
                min={data.minWithdrawAmount}
                max={Math.max(data.minWithdrawAmount, data.commissionBalance)}
                required
                placeholder={`最低 ${data.minWithdrawAmount}`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">支付宝账号</label>
              <Input
                required
                placeholder="手机号或邮箱"
                value={alipayAccount}
                onChange={(e) => setAlipayAccount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">真实姓名</label>
              <Input
                required
                placeholder="核对收款人姓名"
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end pt-1">
              <Button type="submit" disabled={submitting || data.commissionBalance < data.minWithdrawAmount}>
                <Send className="h-3.5 w-3.5" />
                {submitting ? "提交中..." : "提交提现申请"}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <th className="px-5 py-3">申请金额</th>
                <th className="px-4 py-3">收款支付宝</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">财务备注</th>
                <th className="px-5 py-3 text-right">申请时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {data.withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-zinc-400">
                    暂无提现记录
                  </td>
                </tr>
              ) : (
                data.withdrawals.map((w) => {
                  const st = STATUS_BADGE[w.status] ?? { label: w.status, variant: "default" as const };
                  return (
                    <tr key={w.id} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3 font-mono font-extrabold">¥{w.amount.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold">{w.realName}</span> ·{" "}
                        <span className="font-mono text-zinc-500">{w.alipayAccount}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-zinc-500">{w.adminNote || "—"}</td>
                      <td className="px-5 py-3 text-right font-mono text-[11px] text-zinc-400">
                        {w.createdAt.slice(0, 16).replace("T", " ")}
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
