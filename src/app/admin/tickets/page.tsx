"use client";

import * as React from "react";
import {
  CheckCircle2,
  Inbox,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

interface TicketItem {
  id: string;
  subject: string;
  status: "OPEN" | "REPLIED" | "CLOSED";
  guestEmail: string | null;
  createdAt?: string;
  user: { email: string } | null;
  order: { orderNo: string } | null;
  messages: Array<{ id: string; authorType: string; content: string; createdAt: string }>;
}

const QUICK_REPLIES = [
  "您好，已核实您的订单，问题已处理完成，请刷新订单页面查收！",
  "您好，如需 1 对 1 免费远程配置 Claude Code / Codex 环境，请前往网站顶部「免费搭环境」扫码加好友，工程师 10 分钟帮您装通。",
  "您好，已为您重新补发可用新卡密，请查收邮箱或订单详情页。",
];

export default function AdminTicketsPage() {
  const [items, setItems] = React.useState<TicketItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/admin/tickets");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      setSelectedId((prev) => prev || data.items[0]?.id || null);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/tickets")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setItems(data.items);
        setSelectedId((prev) => prev || data.items[0]?.id || null);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return items.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.subject.toLowerCase().includes(q) ||
        (t.user?.email ?? t.guestEmail ?? "").toLowerCase().includes(q) ||
        (t.order?.orderNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQ]);

  const activeTicket =
    filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  async function sendReply() {
    if (!activeTicket || !replyText.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/admin/tickets/${activeTicket.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyText.trim() }),
      });
      if (res.ok) {
        setReplyText("");
        void reload();
      }
    } finally {
      setSending(false);
    }
  }

  async function updateStatus(id: string, nextStatus: "OPEN" | "CLOSED") {
    await fetch(`/api/admin/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    void reload();
  }

  const openCount = items.filter((t) => t.status === "OPEN").length;
  const repliedCount = items.filter((t) => t.status === "REPLIED").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">售后工单工作台</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            双栏会话式工单处理，内置高频快捷回复模板，一键回复并同步通知买家。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="orange">待回复 {openCount}</Badge>
          <Badge variant="green">处理中 {repliedCount}</Badge>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            <RefreshCw className="h-3.5 w-3.5" />
            刷新
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "OPEN", label: `待回复 (${openCount})` },
              { key: "REPLIED", label: `已回复 (${repliedCount})` },
              {
                key: "CLOSED",
                label: `已关闭 (${items.filter((t) => t.status === "CLOSED").length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : "text-zinc-500 hover:bg-black/[0.04] hover:text-[#09090b] dark:text-zinc-400"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="搜索标题、邮箱或订单号..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Master-Detail Split Inbox */}
      {filtered.length === 0 ? (
        <Card className="py-16 text-center text-xs text-zinc-400 space-y-2">
          <Inbox className="mx-auto h-7 w-7 opacity-40" />
          <p className="font-semibold text-zinc-600 dark:text-zinc-300">当前筛选下暂无工单</p>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left 4 Cols: Queue List */}
          <div className="space-y-2 lg:col-span-4">
            {filtered.map((t) => {
              const active = activeTicket?.id === t.id;
              const lastMsg = t.messages[t.messages.length - 1];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#09090b] bg-[#09090b] text-white shadow-[0_14px_28px_-14px_rgba(9,9,11,0.5)] dark:border-white dark:bg-white dark:text-[#09090b]"
                      : "border-black/[0.08] bg-white hover:border-black/20 dark:border-white/10 dark:bg-[#10121a] dark:hover:border-white/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-1 text-xs font-bold">{t.subject}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        active
                          ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#09090b]"
                          : t.status === "OPEN"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : t.status === "REPLIED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-black/[0.06] text-zinc-500 dark:bg-white/10 dark:text-zinc-400"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p
                    className={`mt-1 truncate font-mono text-[11px] ${
                      active ? "text-zinc-300 dark:text-zinc-600" : "text-zinc-500"
                    }`}
                  >
                    {t.user?.email || t.guestEmail || "游客"}
                    {t.order ? ` · #${t.order.orderNo}` : ""}
                  </p>
                  {lastMsg && (
                    <p
                      className={`mt-2 line-clamp-1 text-[11px] ${
                        active ? "text-zinc-400 dark:text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      {lastMsg.content}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right 8 Cols: Active Conversation Thread */}
          {activeTicket && (
            <Card className="flex flex-col overflow-hidden lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] bg-[#faf9f6] px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#09090b] dark:text-white" />
                    <h2 className="text-sm font-extrabold">{activeTicket.subject}</h2>
                  </div>
                  <p className="font-mono text-[11px] text-zinc-500">
                    用户：{activeTicket.user?.email || activeTicket.guestEmail || "-"}
                    {activeTicket.order ? ` · 关联订单 ${activeTicket.order.orderNo}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {activeTicket.status !== "CLOSED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateStatus(activeTicket.id, "CLOSED")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      关闭工单
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateStatus(activeTicket.id, "OPEN")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      重新开启
                    </Button>
                  )}
                </div>
              </div>

              {/* Message Stream */}
              <div className="flex-1 space-y-3 p-6 max-h-[420px] overflow-y-auto">
                {activeTicket.messages.map((m) => {
                  const isStaff = m.authorType !== "USER";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isStaff ? "items-end" : "items-start"}`}
                    >
                      <span className="mb-1 px-1 font-mono text-[10px] text-zinc-400">
                        {isStaff ? "客服 / 管理员" : "买家"} ·{" "}
                        {m.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                          isStaff
                            ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                            : "border border-black/[0.08] bg-[#faf9f6] text-[#09090b] dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100"
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reply Box with Quick Reply Templates */}
              {activeTicket.status !== "CLOSED" && (
                <div className="border-t border-black/[0.06] bg-[#faf9f6] p-4 space-y-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setReplyText(tpl)}
                        className="rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-[10px] font-medium text-zinc-600 transition-colors hover:border-[#09090b] hover:text-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
                      >
                        快捷回复 #{i + 1}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      placeholder="输入回复内容（Ctrl + Enter 快速发送）..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          void sendReply();
                        }
                      }}
                      className="flex-1 rounded-xl border border-black/[0.1] bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
                    />
                    <Button
                      onClick={() => void sendReply()}
                      disabled={sending || !replyText.trim()}
                      className="self-end"
                    >
                      <Send className="h-3.5 w-3.5" />
                      发送
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
