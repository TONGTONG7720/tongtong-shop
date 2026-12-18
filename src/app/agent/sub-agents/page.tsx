"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, ShieldBan, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { VipBadge } from "@/components/vip-badge";

interface SubAgentItem {
  id: string;
  email: string;
  nickname: string | null;
  status: "ACTIVE" | "BANNED";
  affCode: string;
  vipLevel: number;
  vipTitle: string;
  totalSalesVolume: number;
  referralOrders: number;
  referralVolume: number;
  teamSpreadEarned: number;
  createdAt: string;
}

interface SubAgentsResponse {
  inviteCode: string;
  inviteUrl: string;
  subAgents: SubAgentItem[];
}

export default function AgentSubAgentsPage() {
  const [data, setData] = React.useState<SubAgentsResponse | null>(null);
  const [forbidden, setForbidden] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [nickname, setNickname] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  async function reload() {
    const res = await fetch("/api/agent/sub-agents");
    if (res.status === 403) {
      setForbidden(true);
      return;
    }
    const d = await res.json();
    if (res.ok) setData(d);
    else setError(d.error || "加载失败");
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

  async function handleCopyInvite() {
    if (!data) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const text = data.inviteUrl.startsWith("http") ? data.inviteUrl : `${origin}${data.inviteUrl}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleCreateSubAgent(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/agent/sub-agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, nickname, password }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "开通失败", true);
      setData(d);
      setEmail("");
      setNickname("");
      setPassword("");
      flash("已成功开通直属子代理账号");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(sub: SubAgentItem) {
    const next = sub.status === "ACTIVE" ? "BANNED" : "ACTIVE";
    const res = await fetch("/api/agent/sub-agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subAgentId: sub.id, status: next }),
    });
    const d = await res.json();
    if (!res.ok) return flash(d.error || "操作失败", true);
    setData(d);
    flash(next === "BANNED" ? `已暂停子代理 ${sub.email}` : `已恢复子代理 ${sub.email}`);
  }

  if (forbidden) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-base font-extrabold">仅超级代理商支持招募及管理子代理</p>
        <p className="text-xs text-zinc-500">
          当前账号为普通合作代理（严格两级架构上限，子代理无法继续招募下级）。如需升级超级代理请联系平台超管。
        </p>
        <Link href="/agent">
          <Button size="sm">返回运营总览</Button>
        </Link>
      </Card>
    );
  }

  if (!data) {
    return <Card className="p-6 text-sm text-zinc-500">{error || "正在加载子代理团队..."}</Card>;
  }

  const totalSpread = data.subAgents.reduce((sum, s) => sum + s.teamSpreadEarned, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">子代理招募与团队管理</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          分享专属招募链接或直接为团队成员开通账号。所有子代理均只能按您设定的「子代理拿货价」采购或推广。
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
        {/* Invite Link + Stats */}
        <Card className="p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#D97757]" />
              <h2 className="text-sm font-extrabold">团队概括与招募链接</h2>
            </div>
            <Badge>{data.subAgents.length} 位子代理</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-black/[0.07] bg-[#faf9f6] p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-[11px] text-zinc-500">团队子代理人数</p>
              <p className="mt-1 font-mono text-xl font-extrabold">{data.subAgents.length}</p>
            </div>
            <div className="rounded-xl border border-black/[0.07] bg-[#faf9f6] p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-[11px] text-zinc-500">累计赚取团队差价</p>
              <p className="mt-1 font-mono text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                ¥{totalSpread.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3.5">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
              专属子代理注册招募链接
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-amber-500/20 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09090b]">
                {data.inviteUrl}
              </code>
              <Button size="sm" onClick={() => void handleCopyInvite()}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "已复制" : "复制"}
              </Button>
            </div>
            <p className="text-[11px] text-zinc-500">
              对方通过此链接完成邮箱注册后，自动成为您的直属子代理并跳转代理工作台。
            </p>
          </div>
        </Card>

        {/* Direct Creation Form */}
        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus className="h-4 w-4 text-[#10A37F]" />
            <h2 className="text-sm font-extrabold">直接开通新子代理账号</h2>
          </div>

          <form onSubmit={handleCreateSubAgent} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold">子代理登录邮箱 *</label>
              <Input
                type="email"
                required
                placeholder="subagent@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">子代理昵称 / 备注</label>
              <Input
                placeholder="例如：华南区分销商"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold">初始登录密码 (至少 6 位) *</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  required
                  minLength={6}
                  placeholder="设置初始登录密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" disabled={submitting} className="shrink-0">
                  {submitting ? "开通中..." : "立即开通子代理"}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      </div>

      {/* Sub-Agent Roster */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <th className="px-5 py-3">子代理账号</th>
                <th className="px-4 py-3">VIP 等级</th>
                <th className="px-4 py-3">累计成交额</th>
                <th className="px-4 py-3">直推业绩</th>
                <th className="px-4 py-3">为我贡献差价</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-5 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {data.subAgents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-zinc-400">
                    尚未开通任何子代理，立即使用上方表单或招募链接邀请吧
                  </td>
                </tr>
              ) : (
                data.subAgents.map((s) => (
                  <tr key={s.id} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-bold text-[#09090b] dark:text-white">
                        {s.nickname || s.email.split("@")[0]}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-400">
                        {s.email} · {s.affCode}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <VipBadge level={s.vipLevel} size="xs" showTitle customTitle={s.vipTitle} />
                    </td>
                    <td className="px-4 py-3 font-mono font-bold">
                      ¥{s.totalSalesVolume.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-500">
                      {s.referralOrders} 单 / ¥{s.referralVolume.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                      +¥{s.teamSpreadEarned.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.status === "ACTIVE" ? "green" : "danger"}>
                        {s.status === "ACTIVE" ? "正常" : "已停用"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Button
                        size="sm"
                        variant={s.status === "ACTIVE" ? "ghost" : "outline"}
                        onClick={() => void toggleStatus(s)}
                      >
                        {s.status === "ACTIVE" ? (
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
