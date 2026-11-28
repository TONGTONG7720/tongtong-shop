"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface SharedAcc {
  id: string;
  username: string;
  password: string;
  extraInfo: string | null;
  maxSeats: number;
  expiresAt: string;
  status: string;
  product: { name: string };
  seats: Array<{
    id: string;
    status: string;
    endAt: string | null;
    order: { orderNo: string; guestEmail: string | null };
    user: { email: string } | null;
  }>;
}

const SELECT_CLS =
  "h-10 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100";

export default function AdminSharedAccountsPage() {
  const [accounts, setAccounts] = React.useState<SharedAcc[]>([]);
  const [products, setProducts] = React.useState<Array<{ id: string; name: string }>>([]);
  const [showCreate, setShowCreate] = React.useState(false);

  // Create form
  const [productId, setProductId] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [extraInfo, setExtraInfo] = React.useState("请勿修改账号密码或绑定个人手机号");
  const [maxSeats, setMaxSeats] = React.useState("5");
  const [expiresAt, setExpiresAt] = React.useState("");

  // Edit full account state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({
    username: "",
    password: "",
    extraInfo: "",
    maxSeats: 5,
    expiresAt: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
  });
  const [expandedSeats, setExpandedSeats] = React.useState<Record<string, boolean>>({});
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
      setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 3200);
    }
  }

  const reload = React.useCallback(async () => {
    const aRes = await fetch("/api/admin/shared-accounts");
    if (aRes.ok) {
      const aData = await aRes.json();
      setAccounts(aData.items);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      if (active) {
        setExpiresAt((prev) =>
          prev || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        );
      }
    }, 0);
    Promise.all([fetch("/api/admin/shared-accounts"), fetch("/api/admin/products")]).then(
      async ([aRes, pRes]) => {
        if (!active) return;
        if (aRes.ok) {
          const aData = await aRes.json();
          setAccounts(aData.items);
        }
        if (pRes.ok) {
          const pData = await pRes.json();
          const shared = pData.items.filter(
            (p: { deliveryType: string }) => p.deliveryType === "SHARED"
          );
          setProducts(shared);
          setProductId((prev) => prev || shared[0]?.id || "");
        }
      }
    );
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/shared-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        username: username.trim(),
        password: password.trim(),
        extraInfo: extraInfo.trim() || null,
        maxSeats: Number(maxSeats) || 5,
        expiresAt,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      return flash(d.error || "添加失败", true);
    }
    setUsername("");
    setPassword("");
    setShowCreate(false);
    flash("已新增共享账号并加入自动分座池");
    void reload();
  }

  function startEdit(acc: SharedAcc) {
    setEditingId(acc.id);
    setDraft({
      username: acc.username,
      password: acc.password,
      extraInfo: acc.extraInfo ?? "",
      maxSeats: acc.maxSeats,
      expiresAt: acc.expiresAt.slice(0, 10),
      status: acc.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/shared-accounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: draft.username.trim(),
        password: draft.password.trim(),
        extraInfo: draft.extraInfo.trim() || null,
        maxSeats: Number(draft.maxSeats) || 5,
        expiresAt: draft.expiresAt,
        status: draft.status,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      return flash(d.error || "保存失败", true);
    }
    setEditingId(null);
    flash("共享账号已更新，所有已购座位前台实时同步最新密码");
    void reload();
  }

  async function remove(acc: SharedAcc) {
    if (!window.confirm(`确定删除共享账号 ${acc.username} 吗？`)) return;
    const res = await fetch(`/api/admin/shared-accounts/${acc.id}`, { method: "DELETE" });
    if (!res.ok) return flash("该账号已关联历史座位记录，请点击编辑将其设为停用", true);
    flash("共享账号已删除");
    void reload();
  }

  async function copy(key: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1400);
    } catch {
      // ignore
    }
  }

  const totalSeats = accounts.reduce((s, a) => s + a.maxSeats, 0);
  const usedSeats = accounts.reduce(
    (s, a) => s + a.seats.filter((x) => x.status === "ACTIVE" || x.status === "PENDING").length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">共享账号池管理</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            可视化监控拼车席位占用率；随时轮换密码、调整最大座位数与到期时间，前台订单页秒级同步。
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showCreate ? "收起添加" : "添加共享账号"}
        </Button>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">账号池总数</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{accounts.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">总配置席位</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{totalSeats}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">当前在用席位</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{usedSeats}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">剩余可售空座</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {Math.max(0, totalSeats - usedSeats)}
          </p>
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

      {/* Collapsible Add Form */}
      {showCreate && (
        <Card className="p-5 space-y-4">
          <p className="text-sm font-bold">录入新共享账号</p>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
            <select
              className={SELECT_CLS}
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Input
              required
              placeholder="登录邮箱 / 账号"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <Input
              required
              placeholder="登录密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Input
              type="number"
              min="1"
              placeholder="最大座位数"
              value={maxSeats}
              onChange={(e) => setMaxSeats(e.target.value)}
            />
            <Input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
            <Input
              placeholder="使用注意事项（展示给买家）"
              value={extraInfo}
              onChange={(e) => setExtraInfo(e.target.value)}
            />
            <div className="sm:col-span-3 flex gap-2">
              <Button type="submit">保存并启用</Button>
              <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                取消
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Account Pool Cards */}
      <div className="space-y-4">
        {accounts.map((acc) => {
          const activeCount = acc.seats.filter(
            (s) => s.status === "ACTIVE" || s.status === "PENDING"
          ).length;
          const pct = Math.min(100, Math.round((activeCount / Math.max(1, acc.maxSeats)) * 100));
          const isEditing = editingId === acc.id;
          const seatsOpen = Boolean(expandedSeats[acc.id]);

          return (
            <Card key={acc.id} className="p-5 space-y-4">
              {isEditing ? (
                <div className="space-y-4">
                  <p className="text-xs font-bold">编辑共享账号信息（改密立即同步前台）</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">共享账号</label>
                      <Input
                        value={draft.username}
                        onChange={(e) => setDraft((d) => ({ ...d, username: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">
                        最新密码（实时生效）
                      </label>
                      <Input
                        className="font-mono"
                        value={draft.password}
                        onChange={(e) => setDraft((d) => ({ ...d, password: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">最大座位数</label>
                      <Input
                        type="number"
                        min="1"
                        value={draft.maxSeats}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, maxSeats: Number(e.target.value) }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">账号到期日</label>
                      <Input
                        type="date"
                        value={draft.expiresAt}
                        onChange={(e) => setDraft((d) => ({ ...d, expiresAt: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">状态</label>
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
                        <option value="ACTIVE">启用分座</option>
                        <option value="INACTIVE">暂停分配</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-zinc-500">买家提示备注</label>
                      <Input
                        value={draft.extraInfo}
                        onChange={(e) => setDraft((d) => ({ ...d, extraInfo: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => void saveEdit(acc.id)}>
                      <Check className="h-3.5 w-3.5" />
                      保存并同步密码
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      取消
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold">{acc.username}</span>
                        <button
                          type="button"
                          onClick={() => void copy(`u-${acc.id}`, acc.username)}
                          className="rounded p-1 text-zinc-400 hover:text-[#09090b] cursor-pointer"
                        >
                          {copiedKey === `u-${acc.id}` ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                        <Badge variant={acc.status === "ACTIVE" ? "green" : "danger"}>
                          {acc.status === "ACTIVE" ? "分座中" : "已暂停"}
                        </Badge>
                        <Badge variant="default">{acc.product.name}</Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5" />
                          当前密码：
                          <strong className="font-mono text-[#09090b] dark:text-white">
                            {acc.password}
                          </strong>
                          <button
                            type="button"
                            onClick={() => void copy(`p-${acc.id}`, acc.password)}
                            className="rounded p-0.5 text-zinc-400 hover:text-[#09090b] cursor-pointer"
                          >
                            {copiedKey === `p-${acc.id}` ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </span>
                        <span>到期：{acc.expiresAt.slice(0, 10)}</span>
                      </div>

                      {/* Occupancy Progress Bar */}
                      <div className="max-w-sm space-y-1 pt-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="text-zinc-500">席位占用</span>
                          <span className="font-mono">
                            {activeCount} / {acc.maxSeats} 座 ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#09090b] transition-all dark:bg-white"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => startEdit(acc)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        改密 / 编辑
                      </Button>
                      <button
                        type="button"
                        onClick={() => void remove(acc)}
                        disabled={acc.seats.length > 0}
                        title={acc.seats.length > 0 ? "已有座位记录，无法直接删除" : "删除账号"}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] text-zinc-400 hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed dark:border-white/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Allocated Seats List */}
                  {acc.seats.length > 0 && (
                    <div className="border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSeats((p) => ({ ...p, [acc.id]: !p[acc.id] }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[#09090b] cursor-pointer dark:text-zinc-300"
                      >
                        {seatsOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        已分配席位明细（{acc.seats.length} 条记录）
                      </button>
                      {seatsOpen && (
                        <div className="mt-2.5 divide-y divide-black/[0.05] rounded-xl border border-black/[0.06] bg-[#faf9f6] text-xs dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-white/[0.02]">
                          {acc.seats.map((s) => (
                            <div
                              key={s.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                            >
                              <div className="font-mono text-[11px]">
                                <span className="font-bold text-[#09090b] dark:text-white">
                                  {s.order.orderNo}
                                </span>{" "}
                                · {s.user?.email || s.order.guestEmail || "-"}
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant={s.status === "ACTIVE" ? "green" : "default"}>
                                  {s.status}
                                </Badge>
                                <span className="font-mono text-[11px] text-zinc-400">
                                  到期 {s.endAt ? s.endAt.slice(0, 10) : "-"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
