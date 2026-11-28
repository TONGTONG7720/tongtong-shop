"use client";

import * as React from "react";
import { Check, Copy, Dices, Edit3, Plus, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface CouponItem {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED";
  value: string;
  minAmount: string;
  maxUses: number | null;
  usedCount: number;
  perUserLimit: number;
  endsAt: string | null;
  status: "ACTIVE" | "INACTIVE";
}

const SELECT_CLS =
  "h-10 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100";

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "VIP";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function AdminCouponsPage() {
  const [items, setItems] = React.useState<CouponItem[]>([]);
  const [code, setCode] = React.useState("");
  const [type, setType] = React.useState<"PERCENT" | "FIXED">("PERCENT");
  const [value, setValue] = React.useState("10");
  const [minAmount, setMinAmount] = React.useState("20");
  const [maxUses, setMaxUses] = React.useState("100");
  const [perUserLimit, setPerUserLimit] = React.useState("3");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
    maxUses: "",
    endsAt: "",
  });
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
    const res = await fetch("/api/admin/coupons");
    if (res.ok) setItems((await res.json()).items);
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/coupons")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setItems(d.items);
      });
    return () => {
      active = false;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        type,
        value,
        minAmount: minAmount || "0",
        maxUses: maxUses ? Number(maxUses) : null,
        perUserLimit: Number(perUserLimit) || 1,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      return flash(d.error || "创建失败（优惠码可能已存在）", true);
    }
    setCode("");
    flash("新优惠券已生效");
    void reload();
  }

  function startEdit(c: CouponItem) {
    setEditingId(c.id);
    setDraft({
      status: c.status,
      maxUses: c.maxUses ? String(c.maxUses) : "",
      endsAt: c.endsAt ? c.endsAt.slice(0, 10) : "",
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/coupons/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: draft.status,
        maxUses: draft.maxUses ? Number(draft.maxUses) : null,
        endsAt: draft.endsAt || null,
      }),
    });
    if (!res.ok) return flash("更新失败", true);
    setEditingId(null);
    flash("优惠券配置已更新");
    void reload();
  }

  async function toggleStatus(c: CouponItem) {
    await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: c.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }),
    });
    flash(c.status === "ACTIVE" ? `已停用 ${c.code}` : `已启用 ${c.code}`);
    void reload();
  }

  async function remove(c: CouponItem) {
    if (!window.confirm(`确定删除优惠券 ${c.code} 吗？`)) return;
    await fetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" });
    flash(`已删除 ${c.code}`);
    void reload();
  }

  async function copyCode(c: CouponItem) {
    try {
      await navigator.clipboard.writeText(c.code);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId((p) => (p === c.id ? null : p)), 1400);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">营销优惠券管理</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          支持百分比折扣与固定立减，实时追踪核销进度，随时在线启停或调整使用上限。
        </p>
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

      {/* Create Coupon Card */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-bold">新建营销优惠码</p>
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-6">
          <div className="flex gap-1.5 sm:col-span-2">
            <Input
              required
              className="font-mono uppercase"
              placeholder="优惠码 (如 VIP20)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="随机生成优惠码"
              onClick={() => setCode(randomCode())}
            >
              <Dices className="h-4 w-4" />
            </Button>
          </div>
          <select
            className={SELECT_CLS}
            value={type}
            onChange={(e) => setType(e.target.value as never)}
          >
            <option value="PERCENT">百分比折扣 (%)</option>
            <option value="FIXED">固定立减 (¥)</option>
          </select>
          <Input
            required
            type="number"
            step="0.01"
            placeholder={type === "PERCENT" ? "折扣值 (如 10=9折)" : "立减金额 ¥"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <Input
            type="number"
            step="0.01"
            placeholder="门槛 ¥"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
          />
          <Input
            type="number"
            placeholder="总次数 (空=无限)"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
          />
          <div className="flex items-center gap-2 sm:col-span-6">
            <span className="text-xs text-zinc-500">每人限用：</span>
            <Input
              type="number"
              min="1"
              className="w-24"
              value={perUserLimit}
              onChange={(e) => setPerUserLimit(e.target.value)}
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              创建并启用
            </Button>
          </div>
        </form>
      </Card>

      {/* Coupons List */}
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((c) => {
          const isEditing = editingId === c.id;
          const pct = c.maxUses ? Math.min(100, Math.round((c.usedCount / c.maxUses) * 100)) : 0;

          return (
            <Card key={c.id} className="p-5 space-y-3.5">
              {isEditing ? (
                <div className="space-y-3">
                  <p className="font-mono text-sm font-bold">编辑优惠券：{c.code}</p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-500">状态</label>
                      <select
                        className={`${SELECT_CLS} w-full`}
                        value={draft.status}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            status: e.target.value as "ACTIVE" | "INACTIVE",
                          }))
                        }
                      >
                        <option value="ACTIVE">启用中</option>
                        <option value="INACTIVE">已停用</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-500">总次数上限</label>
                      <Input
                        type="number"
                        placeholder="留空=无限"
                        value={draft.maxUses}
                        onChange={(e) => setDraft((d) => ({ ...d, maxUses: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-500">截止日期</label>
                      <Input
                        type="date"
                        value={draft.endsAt}
                        onChange={(e) => setDraft((d) => ({ ...d, endsAt: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => void saveEdit(c.id)}>
                      <Check className="h-3.5 w-3.5" />
                      保存
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      取消
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lg font-extrabold tracking-wide">
                          {c.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyCode(c)}
                          className="rounded p-1 text-zinc-400 hover:text-[#09090b] cursor-pointer"
                        >
                          {copiedId === c.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Badge variant={c.status === "ACTIVE" ? "green" : "danger"}>
                          {c.status === "ACTIVE" ? "生效中" : "已停用"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {c.type === "PERCENT"
                          ? `立享 ${100 - Number(c.value)}% 折（减 ${c.value}%）`
                          : `订单满 ¥${c.minAmount} 立减 ¥${c.value}`}
                        {" · "}门槛 ¥{c.minAmount} · 每人限 {c.perUserLimit} 次
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => startEdit(c)}>
                        <Edit3 className="h-3 w-3" />
                        编辑
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void toggleStatus(c)}>
                        {c.status === "ACTIVE" ? "停用" : "启用"}
                      </Button>
                      <button
                        type="button"
                        onClick={() => void remove(c)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] text-zinc-400 hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-white/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[11px] text-zinc-500">
                      <span>已核销 {c.usedCount} 次</span>
                      <span>上限 {c.maxUses ?? "不限"}</span>
                    </div>
                    {c.maxUses && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#09090b] dark:bg-white"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
