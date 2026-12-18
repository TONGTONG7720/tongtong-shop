"use client";

import * as React from "react";
import {
  Check,
  Crown,
  Layers,
  RefreshCw,
  Save,
  Search,
  ShieldBan,
  ShieldCheck,
  Sliders,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";
import type { AgentSystemSettings, VipTierConfig } from "@/lib/vip-tiers";

interface AgentRosterItem {
  id: string;
  email: string;
  nickname: string | null;
  role: "AGENT" | "SUPER_AGENT";
  status: "ACTIVE" | "BANNED";
  affCode: string;
  vipLevel: number;
  vipTitle: string;
  totalSalesVolume: number;
  commissionBalance: number;
  parentAgentId: string | null;
  parentAgent: { id: string; email: string; nickname: string | null; affCode: string } | null;
  customFloorDiscountPercent: number;
  brandEnabled: boolean;
  brandShopName: string;
  subAgentCount: number;
  referralOrderCount: number;
  commissionCount: number;
  createdAt: string;
}

interface SuperAgentOption {
  id: string;
  email: string;
  nickname: string | null;
  affCode: string;
  vipLevel: number;
}

interface ConfigSkuItem {
  skuId: string;
  productName: string;
  categoryName: string;
  skuName: string;
  retailPrice: number;
  upstreamCost: number | null;
  platformFloorOverride: number | null;
  computedSuperFloor: number;
}

export default function AdminAgentsPage() {
  const [tab, setTab] = React.useState<"roster" | "floor" | "vip">("roster");
  const [agents, setAgents] = React.useState<AgentRosterItem[]>([]);
  const [superAgents, setSuperAgents] = React.useState<SuperAgentOption[]>([]);
  const [config, setConfig] = React.useState<AgentSystemSettings | null>(null);
  const [skus, setSkus] = React.useState<ConfigSkuItem[]>([]);

  const [roleFilter, setRoleFilter] = React.useState<"all" | "SUPER_AGENT" | "AGENT">("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [skuSearch, setSkuSearch] = React.useState("");

  // Create / promote form state
  const [formMode, setFormMode] = React.useState<"create" | "promote">("create");
  const [formEmail, setFormEmail] = React.useState("");
  const [formNickname, setFormNickname] = React.useState("");
  const [formPassword, setFormPassword] = React.useState("");
  const [formRole, setFormRole] = React.useState<"SUPER_AGENT" | "AGENT">("SUPER_AGENT");
  const [formParentId, setFormParentId] = React.useState("");
  const [formDiscount, setFormDiscount] = React.useState("0");
  const [submitting, setSubmitting] = React.useState(false);

  // Per-agent extra discount drafts & per-SKU floor drafts
  const [discountDrafts, setDiscountDrafts] = React.useState<Record<string, string>>({});
  const [floorDrafts, setFloorDrafts] = React.useState<Record<string, string>>({});
  const [savingSystem, setSavingSystem] = React.useState(false);
  const [savingSkuId, setSavingSkuId] = React.useState<string | null>(null);
  const [recalculating, setRecalculating] = React.useState(false);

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

  function applyRoster(d: { agents: AgentRosterItem[]; superAgents: SuperAgentOption[] }) {
    setAgents(d.agents);
    setSuperAgents(d.superAgents);
    const map: Record<string, string> = {};
    for (const a of d.agents) {
      map[a.id] = String(a.customFloorDiscountPercent ?? 0);
    }
    setDiscountDrafts(map);
  }

  function applyConfig(d: { settings: AgentSystemSettings; skus: ConfigSkuItem[] }) {
    setConfig(d.settings);
    setSkus(d.skus);
    const map: Record<string, string> = {};
    for (const s of d.skus) {
      map[s.skuId] = s.platformFloorOverride !== null ? String(s.platformFloorOverride) : "";
    }
    setFloorDrafts(map);
  }

  React.useEffect(() => {
    Promise.all([
      fetch("/api/admin/agents").then((r) => r.json()),
      fetch("/api/admin/agents/config").then((r) => r.json()),
    ])
      .then(([rosterRes, cfgRes]) => {
        if (rosterRes.agents) applyRoster(rosterRes);
        if (cfgRes.settings) applyConfig(cfgRes);
      })
      .catch(() => setError("加载代理系统配置失败"));
  }, []);

  async function handleCreateOrPromote(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/admin/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: formMode,
          email: formEmail,
          nickname: formNickname || undefined,
          password: formMode === "create" ? formPassword : undefined,
          role: formRole,
          parentAgentId: formRole === "AGENT" ? formParentId || null : null,
          customFloorDiscountPercent: Math.max(0, Math.min(20, Number(formDiscount) || 0)),
        }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "操作失败", true);
      applyRoster(d);
      setFormEmail("");
      setFormNickname("");
      setFormPassword("");
      setFormDiscount("0");
      flash(formMode === "create" ? "新代理账号创建成功" : "已将该用户设为认证代理");
    } finally {
      setSubmitting(false);
    }
  }

  async function patchAgent(payload: Record<string, unknown>, okMsg: string) {
    const res = await fetch("/api/admin/agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) return flash(d.error || "更新失败", true);
    applyRoster(d);
    flash(okMsg);
  }

  async function saveSystemSettings() {
    if (!config) return;
    setSavingSystem(true);
    setError("");
    try {
      const res = await fetch("/api/admin/agents/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "system",
          superAgentFloorMode: config.superAgentFloorMode,
          superAgentFloorValue: Number(config.superAgentFloorValue) || 0,
          standaloneAgentMarkupPercent: Number(config.standaloneAgentMarkupPercent) || 0,
          vipTiers: config.vipTiers,
        }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "保存失败", true);
      applyConfig(d);
      flash("平台代理底价与 VIP 阶梯规则已保存生效");
    } finally {
      setSavingSystem(false);
    }
  }

  async function saveSkuFloor(skuId: string, clear = false) {
    const raw = clear ? "" : (floorDrafts[skuId] ?? "").trim();
    const floorPrice = raw ? Number(raw) : null;
    if (floorPrice !== null && (!Number.isFinite(floorPrice) || floorPrice <= 0)) {
      return flash("请输入有效单品超代底价", true);
    }
    setSavingSkuId(skuId);
    try {
      const res = await fetch("/api/admin/agents/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sku_floor", skuId, floorPrice }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "保存失败", true);
      applyConfig(d);
      flash(floorPrice === null ? "已恢复按全局底价规则计算" : "已保存单品平台底价");
    } finally {
      setSavingSkuId(null);
    }
  }

  async function handleRecalculateVip() {
    setRecalculating(true);
    try {
      const res = await fetch("/api/admin/agents/recalculate-vip", { method: "POST" });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "重算失败", true);
      const rosterRes = await fetch("/api/admin/agents").then((r) => r.json());
      if (rosterRes.agents) applyRoster(rosterRes);
      flash(`已完成全员 (${d.updated} 位代理) 累计交易额与 VIP 等级同步重算`);
    } finally {
      setRecalculating(false);
    }
  }

  function updateVipTierField(level: number, field: keyof VipTierConfig, value: string) {
    if (!config) return;
    setConfig({
      ...config,
      vipTiers: config.vipTiers.map((t) => {
        if (t.level !== level) return t;
        if (field === "name") return { ...t, name: value };
        const n = Number(value);
        return { ...t, [field]: Number.isFinite(n) ? n : 0 };
      }),
    });
  }

  const filteredAgents = agents.filter((a) => {
    if (roleFilter !== "all" && a.role !== roleFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      a.email.toLowerCase().includes(q) ||
      (a.nickname ?? "").toLowerCase().includes(q) ||
      a.affCode.toLowerCase().includes(q)
    );
  });

  const filteredSkus = skus.filter((s) => {
    const q = skuSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.productName.toLowerCase().includes(q) ||
      s.skuName.toLowerCase().includes(q) ||
      s.categoryName.toLowerCase().includes(q)
    );
  });

  const superCount = agents.filter((a) => a.role === "SUPER_AGENT").length;
  const subCount = agents.filter((a) => a.role === "AGENT").length;
  const totalAgentVol = agents.reduce((sum, a) => sum + a.totalSalesVolume, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">分级代理商与 VIP 体系</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            统一管理超级代理商与下属子代理、设定平台拿货保底价防亏本，并自定义 VIP 1–10 级动态升级阶梯。
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-black/[0.08] bg-white p-1.5 dark:border-white/10 dark:bg-[#10121a]">
          {(
            [
              { key: "roster", label: "代理团队", icon: Users },
              { key: "floor", label: "拿货底价", icon: Sliders },
              { key: "vip", label: "VIP 1-10 阶梯", icon: Crown },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.key
                    ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                    : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">认证代理总人数</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold">{agents.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">超级代理 (SUPER_AGENT)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {superCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">普通合作代理 (AGENT)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold">{subCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">代理网络累计业绩口径</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ¥{totalAgentVol.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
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

      {/* TAB 1: ROSTER & ONBOARDING */}
      {tab === "roster" && (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#D97757]" />
                <h2 className="text-sm font-extrabold">新增或晋升代理商</h2>
              </div>
              <div className="flex gap-1 rounded-xl border border-black/[0.08] p-1 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setFormMode("create")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    formMode === "create"
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500"
                  }`}
                >
                  直接创建新代理
                </button>
                <button
                  type="button"
                  onClick={() => setFormMode("promote")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    formMode === "promote"
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500"
                  }`}
                >
                  将已有会员晋升
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateOrPromote} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
              <div className="space-y-1">
                <label className="text-xs font-semibold">代理邮箱 *</label>
                <Input
                  type="email"
                  required
                  placeholder="agent@example.com"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">代理昵称</label>
                <Input
                  placeholder="如：华东总代"
                  value={formNickname}
                  onChange={(e) => setFormNickname(e.target.value)}
                />
              </div>
              {formMode === "create" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">初始登录密码 *</label>
                  <Input
                    type="password"
                    required
                    minLength={6}
                    placeholder="至少 6 位"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold">代理层级</label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as "SUPER_AGENT" | "AGENT")}
                  className="h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
                >
                  <option value="SUPER_AGENT">超级代理 (SUPER_AGENT)</option>
                  <option value="AGENT">合作代理 (AGENT)</option>
                </select>
              </div>
              {formRole === "AGENT" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">归属上级超代</label>
                  <select
                    value={formParentId}
                    onChange={(e) => setFormParentId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
                  >
                    <option value="">直属平台（无上级）</option>
                    {superAgents.map((sa) => (
                      <option key={sa.id} value={sa.id}>
                        {sa.nickname || sa.email} ({sa.affCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold">额外底价折让 (%)</label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="20"
                  value={formDiscount}
                  onChange={(e) => setFormDiscount(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "处理中..." : formMode === "create" ? "创建代理账号" : "确认晋升"}
              </Button>
            </form>
          </Card>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { key: "all", label: `全部 (${agents.length})` },
                  { key: "SUPER_AGENT", label: `超级代理 (${superCount})` },
                  { key: "AGENT", label: `普通代理 (${subCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setRoleFilter(f.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    roleFilter === f.key
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="搜索代理邮箱、昵称或码..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                    <th className="px-5 py-3">代理信息</th>
                    <th className="px-4 py-3">VIP 动态等级</th>
                    <th className="px-4 py-3">层级 / 上级超代</th>
                    <th className="px-4 py-3">累计业绩 / 余额</th>
                    <th className="px-4 py-3">白标独立店</th>
                    <th className="px-4 py-3">专属底价折让 (%)</th>
                    <th className="px-5 py-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredAgents.map((a) => (
                    <tr key={a.id} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold">{a.nickname || a.email.split("@")[0]}</span>
                          {a.status === "BANNED" && <Badge variant="danger">停用</Badge>}
                        </div>
                        <p className="font-mono text-[11px] text-zinc-400">
                          {a.email} · {a.affCode}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <VipBadge level={a.vipLevel} size="xs" showTitle customTitle={a.vipTitle} />
                      </td>
                      <td className="px-4 py-3 space-y-1.5">
                        <select
                          value={a.role}
                          onChange={(e) =>
                            void patchAgent(
                              { userId: a.id, role: e.target.value },
                              `已调整 ${a.email} 为 ${e.target.value}`
                            )
                          }
                          className="h-8 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
                        >
                          <option value="SUPER_AGENT">SUPER_AGENT (超代)</option>
                          <option value="AGENT">AGENT (代理)</option>
                          <option value="USER">降级为普通会员 (USER)</option>
                        </select>
                        {a.role === "SUPER_AGENT" ? (
                          <p className="text-[10px] text-zinc-400">旗下 {a.subAgentCount} 位子代理</p>
                        ) : (
                          <select
                            value={a.parentAgentId ?? ""}
                            onChange={(e) =>
                              void patchAgent(
                                { userId: a.id, parentAgentId: e.target.value || null },
                                `已更新 ${a.email} 的所属上级超代`
                              )
                            }
                            className="block h-7 rounded-lg border border-black/[0.08] bg-white px-2 text-[11px] outline-none dark:border-white/10 dark:bg-[#10121a]"
                          >
                            <option value="">直属平台</option>
                            {superAgents
                              .filter((sa) => sa.id !== a.id)
                              .map((sa) => (
                                <option key={sa.id} value={sa.id}>
                                  上级: {sa.nickname || sa.affCode}
                                </option>
                              ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <p className="font-bold">¥{a.totalSalesVolume.toFixed(2)}</p>
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                          可提 ¥{a.commissionBalance.toFixed(2)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {a.brandEnabled ? (
                          <Badge variant="green">{a.brandShopName}</Badge>
                        ) : (
                          <span className="text-zinc-400">未开启</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="20"
                            value={discountDrafts[a.id] ?? "0"}
                            onChange={(e) =>
                              setDiscountDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))
                            }
                            className="h-8 w-16 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 font-mono text-xs outline-none dark:border-white/12 dark:bg-white/[0.04]"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void patchAgent(
                                {
                                  userId: a.id,
                                  customFloorDiscountPercent: Math.max(
                                    0,
                                    Math.min(20, Number(discountDrafts[a.id]) || 0)
                                  ),
                                },
                                `已保存 ${a.email} 专属底价折让`
                              )
                            }
                          >
                            保存
                          </Button>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          size="sm"
                          variant={a.status === "ACTIVE" ? "ghost" : "outline"}
                          onClick={() =>
                            void patchAgent(
                              {
                                userId: a.id,
                                status: a.status === "ACTIVE" ? "BANNED" : "ACTIVE",
                              },
                              a.status === "ACTIVE" ? `已封禁代理 ${a.email}` : `已恢复代理 ${a.email}`
                            )
                          }
                        >
                          {a.status === "ACTIVE" ? (
                            <>
                              <ShieldBan className="h-3.5 w-3.5 text-red-500" />
                              停用
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                              恢复
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: PLATFORM SUPER FLOOR PRICING */}
      {tab === "floor" && config && (
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#D97757]" />
              <h2 className="text-sm font-extrabold">平台超级代理拿货底价全局规则（硬保底永不低于上游进货成本）</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-4 items-end">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">超代底价基准模式</label>
                <select
                  value={config.superAgentFloorMode}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      superAgentFloorMode: e.target.value as "cost_markup" | "retail_discount",
                    })
                  }
                  className="h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
                >
                  <option value="cost_markup">上游进货成本加成 (+%)</option>
                  <option value="retail_discount">主站零售价折扣 (-%)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">
                  {config.superAgentFloorMode === "cost_markup" ? "成本加价比例 (%)" : "零售让利折扣 (%)"}
                </label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="200"
                  value={config.superAgentFloorValue}
                  onChange={(e) =>
                    setConfig({ ...config, superAgentFloorValue: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">无上级直属代理附加加价 (%)</label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="200"
                  value={config.standaloneAgentMarkupPercent}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      standaloneAgentMarkupPercent: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <Button disabled={savingSystem} onClick={() => void saveSystemSettings()}>
                <Save className="h-4 w-4" />
                {savingSystem ? "保存中..." : "保存全局底价规则"}
              </Button>
            </div>
          </Card>

          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
              placeholder="搜索商品或规格单品覆盖底价..."
              className="pl-10"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                    <th className="px-5 py-3">商品 / 规格</th>
                    <th className="px-4 py-3">上游进货成本 (仅超管可见)</th>
                    <th className="px-4 py-3">平台零售价</th>
                    <th className="px-4 py-3">生效超代底价 (V1)</th>
                    <th className="px-4 py-3">单品指定底价覆盖</th>
                    <th className="px-5 py-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredSkus.map((s) => (
                    <tr key={s.skuId} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <p className="font-bold">{s.productName}</p>
                        <p className="text-[11px] text-zinc-500">
                          {s.skuName} · {s.categoryName}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-zinc-600 dark:text-zinc-300">
                        {s.upstreamCost !== null ? `¥${s.upstreamCost.toFixed(2)}` : "未录成本"}
                      </td>
                      <td className="px-4 py-3 font-mono">¥{s.retailPrice.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono font-extrabold text-amber-600 dark:text-amber-400">
                        ¥{s.computedSuperFloor.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          step="0.01"
                          min={s.upstreamCost ?? 0.01}
                          placeholder={s.computedSuperFloor.toFixed(2)}
                          value={floorDrafts[s.skuId] ?? ""}
                          onChange={(e) =>
                            setFloorDrafts((prev) => ({ ...prev, [s.skuId]: e.target.value }))
                          }
                          className="h-8 w-28 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 font-mono text-xs outline-none dark:border-white/12 dark:bg-white/[0.04]"
                        />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={savingSkuId === s.skuId}
                            onClick={() => void saveSkuFloor(s.skuId, false)}
                          >
                            保存
                          </Button>
                          {s.platformFloorOverride !== null && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={savingSkuId === s.skuId}
                              onClick={() => void saveSkuFloor(s.skuId, true)}
                            >
                              清除
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: VIP 1-10 LADDER & ANIMATED BADGE PREVIEW */}
      {tab === "vip" && config && (
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold">V1–V10 动态光效徽章实时预览</h2>
                <p className="text-[11px] text-zinc-500">
                  代理达到对应累计交易额门槛后自动升级解锁对应动态徽章、进货额外折让、额外返利及更短冻结期
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={recalculating}
                  onClick={() => void handleRecalculateVip()}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} />
                  {recalculating ? "重算中..." : "全员重算 VIP 等级"}
                </Button>
                <Button size="sm" disabled={savingSystem} onClick={() => void saveSystemSettings()}>
                  <Save className="h-3.5 w-3.5" />
                  {savingSystem ? "保存中..." : "保存 VIP 阶梯配置"}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 rounded-2xl border border-black/[0.08] bg-gradient-to-br from-[#07080d] via-[#0d1018] to-[#09090b] p-5 sm:p-6 shadow-inner">
              {config.vipTiers.map((t) => (
                <VipBadge key={t.level} level={t.level} size="md" showTitle customTitle={t.name} />
              ))}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                    <th className="px-5 py-3">VIP 徽章</th>
                    <th className="px-4 py-3">等级头衔</th>
                    <th className="px-4 py-3">升级成交额门槛 (¥)</th>
                    <th className="px-4 py-3">进货底价折让 (%)</th>
                    <th className="px-4 py-3">额外返利加成 (%)</th>
                    <th className="px-5 py-3">佣金冻结天数</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {config.vipTiers.map((t) => (
                    <tr key={t.level} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <VipBadge level={t.level} size="sm" showTitle customTitle={t.name} />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          className="h-8 w-28 text-xs"
                          value={t.name}
                          onChange={(e) => updateVipTierField(t.level, "name", e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          min="0"
                          disabled={t.level === 1}
                          className="h-8 w-32 font-mono text-xs"
                          value={t.minVolume}
                          onChange={(e) => updateVipTierField(t.level, "minVolume", e.target.value)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="20"
                          className="h-8 w-24 font-mono text-xs"
                          value={t.floorDiscountPercent}
                          onChange={(e) =>
                            updateVipTierField(t.level, "floorDiscountPercent", e.target.value)
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="20"
                          className="h-8 w-24 font-mono text-xs"
                          value={t.commissionBonusPercent}
                          onChange={(e) =>
                            updateVipTierField(t.level, "commissionBonusPercent", e.target.value)
                          }
                        />
                      </td>
                      <td className="px-5 py-3">
                        <Input
                          type="number"
                          min="0"
                          max="30"
                          className="h-8 w-20 font-mono text-xs"
                          value={t.freezeDays}
                          onChange={(e) => updateVipTierField(t.level, "freezeDays", e.target.value)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
