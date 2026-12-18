"use client";

import * as React from "react";
import { Check, Copy, Edit3, Search, ShieldBan, ShieldCheck, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";

interface UserItem {
  id: string;
  email: string;
  nickname: string | null;
  role: "USER" | "AGENT" | "SUPER_AGENT" | "STAFF" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  affCode: string;
  vipLevel?: number;
  customCommissionRate: string | null;
  commissionBalance: string;
  referrer: { email: string; affCode: string } | null;
  parentAgent?: { email: string; affCode: string } | null;
  _count: { orders: number; referrals: number };
}

const SELECT_CLS =
  "h-8 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 text-xs font-semibold outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100";

export default function AdminUsersPage() {
  const [items, setItems] = React.useState<UserItem[]>([]);
  const [filter, setFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [editingRateId, setEditingRateId] = React.useState<string | null>(null);
  const [rateDraft, setRateDraft] = React.useState("");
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
      setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 2800);
    }
  }

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/admin/users");
    const d = await res.json();
    if (res.ok) setItems(d.items);
    else setError(d.error || "无权访问");
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/users")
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

  async function updateUser(id: string, patch: Record<string, unknown>, successMsg: string) {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const d = await res.json();
      return flash(d.error || "操作失败", true);
    }
    flash(successMsg);
    void reload();
  }

  async function saveRate(u: UserItem) {
    const raw = rateDraft.trim();
    if (!raw) {
      await updateUser(u.id, { customCommissionRate: null }, `已恢复 ${u.email} 为默认返佣比例`);
      setEditingRateId(null);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      return flash("请输入有效比例（如 15 表示 15%，或 0.15）", true);
    }
    const normalized = num > 1 ? Number((num / 100).toFixed(4)) : num;
    await updateUser(
      u.id,
      { customCommissionRate: String(normalized) },
      `已将 ${u.email} 返佣比例设为 ${(normalized * 100).toFixed(1)}%`
    );
    setEditingRateId(null);
  }

  async function copyCode(u: UserItem) {
    try {
      await navigator.clipboard.writeText(u.affCode);
      setCopiedId(u.id);
      setTimeout(() => setCopiedId((p) => (p === u.id ? null : p)), 1400);
    } catch {
      // ignore
    }
  }

  const filtered = items.filter((u) => {
    if (filter === "BANNED" && u.status !== "BANNED") return false;
    if (["USER", "AGENT", "SUPER_AGENT", "STAFF", "ADMIN"].includes(filter) && u.role !== filter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      (u.nickname ?? "").toLowerCase().includes(q) ||
      u.affCode.toLowerCase().includes(q)
    );
  });

  const agentCount = items.filter((u) => u._count.referrals > 0 || u.customCommissionRate).length;
  const bannedCount = items.filter((u) => u.status === "BANNED").length;
  const totalBalance = items.reduce((s, u) => s + Number(u.commissionBalance), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">用户与推广代理</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          灵活调整角色权限、为优质代理配置专属返佣比例，并支持一键封禁/解封异常账号。
        </p>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">注册用户总数</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{items.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">活跃推广代理</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{agentCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">可提现余额总计</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">
            ¥{totalBalance.toFixed(2)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">已封禁账号</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{bannedCount}</p>
        </Card>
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

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "USER", label: "普通会员" },
              { key: "AGENT", label: "代理商" },
              { key: "SUPER_AGENT", label: "超级代理" },
              { key: "STAFF", label: "售后客服" },
              { key: "ADMIN", label: "超管" },
              { key: "BANNED", label: `已封禁 (${bannedCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filter === t.key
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
            placeholder="搜索邮箱、昵称或推广码..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Users Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-5 py-3">用户账号</th>
                <th className="px-4 py-3">推广码 & 归属</th>
                <th className="px-4 py-3">订单 / 下级 / 余额</th>
                <th className="px-4 py-3">专属返佣比例</th>
                <th className="px-4 py-3">角色</th>
                <th className="px-5 py-3 text-right">状态操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filtered.map((u) => {
                const isEditingRate = editingRateId === u.id;
                return (
                  <tr
                    key={u.id}
                    className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#09090b] dark:text-white">
                          {u.email}
                        </span>
                        {(u.role === "AGENT" || u.role === "SUPER_AGENT") && (
                          <VipBadge level={u.vipLevel ?? 1} size="xs" />
                        )}
                        {u.status === "BANNED" && <Badge variant="danger">已封禁</Badge>}
                      </div>
                      {u.nickname && <p className="text-[11px] text-zinc-400">{u.nickname}</p>}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1">
                        <span className="rounded-md bg-[#f4f2ec] px-2 py-0.5 font-mono text-[11px] font-bold dark:bg-white/10">
                          {u.affCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyCode(u)}
                          className="rounded p-1 text-zinc-400 hover:text-[#09090b] cursor-pointer"
                        >
                          {copiedId === u.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      {u.referrer && (
                        <p className="mt-0.5 text-[10px] text-zinc-400">
                          上级：{u.referrer.email}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-[11px]">
                      <span>
                        {u._count.orders} 单 · {u._count.referrals} 下级
                      </span>
                      <p className="font-bold text-[#09090b] dark:text-white">
                        余额 ¥{Number(u.commissionBalance).toFixed(2)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      {isEditingRate ? (
                        <div className="flex items-center gap-1.5">
                          <Input
                            className="h-8 w-20 font-mono text-xs"
                            placeholder="如 15"
                            value={rateDraft}
                            onChange={(e) => setRateDraft(e.target.value)}
                          />
                          <Button size="sm" onClick={() => void saveRate(u)}>
                            保存
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingRateId(null)}
                          >
                            取消
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRateId(u.id);
                            setRateDraft(
                              u.customCommissionRate
                                ? String(Number(u.customCommissionRate) * 100)
                                : ""
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.05]"
                        >
                          <span>
                            {u.customCommissionRate
                              ? `${(Number(u.customCommissionRate) * 100).toFixed(1)}%`
                              : "默认比例"}
                          </span>
                          <Edit3 className="h-3 w-3 opacity-60" />
                        </button>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <select
                        className={SELECT_CLS}
                        value={u.role}
                        onChange={(e) =>
                          void updateUser(
                            u.id,
                            { role: e.target.value },
                            `已将 ${u.email} 角色调整为 ${e.target.value}`
                          )
                        }
                      >
                        <option value="USER">USER</option>
                        <option value="AGENT">AGENT</option>
                        <option value="SUPER_AGENT">SUPER_AGENT</option>
                        <option value="STAFF">STAFF</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant={u.status === "ACTIVE" ? "outline" : "default"}
                        onClick={() => {
                          if (
                            u.status === "ACTIVE" &&
                            !window.confirm(`确定封禁账号 ${u.email} 吗？`)
                          ) {
                            return;
                          }
                          void updateUser(
                            u.id,
                            { status: u.status === "ACTIVE" ? "BANNED" : "ACTIVE" },
                            u.status === "ACTIVE" ? `已封禁 ${u.email}` : `已解封 ${u.email}`
                          );
                        }}
                      >
                        {u.status === "ACTIVE" ? (
                          <>
                            <ShieldBan className="h-3.5 w-3.5 text-red-500" />
                            封禁
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3.5 w-3.5" />
                            解封
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
