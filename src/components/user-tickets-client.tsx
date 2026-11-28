"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Clock,
  Headphones,
  MessageSquare,
  Plus,
  QrCode,
  Search,
  Send,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

export interface UserTicketItem {
  id: string;
  subject: string;
  status: string;
  orderNo: string | null;
  updatedAtLabel?: string;
  messages: Array<{
    id: string;
    authorType: string;
    content: string;
    createdAt: string;
  }>;
}

export function UserTicketsClient({ tickets }: { tickets: UserTicketItem[] }) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = React.useState<"all" | "OPEN" | "REPLIED" | "CLOSED">(
    "all"
  );
  const [searchQ, setSearchQ] = React.useState("");
  const [replyText, setReplyText] = React.useState<Record<string, string>>({});
  const [sending, setSending] = React.useState<string | null>(null);

  async function sendReply(ticketId: string) {
    const content = replyText[ticketId]?.trim();
    if (!content) return;
    setSending(ticketId);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setReplyText((prev) => ({ ...prev, [ticketId]: "" }));
        router.refresh();
      }
    } finally {
      setSending(null);
    }
  }

  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const repliedCount = tickets.filter((t) => t.status === "REPLIED").length;
  const closedCount = tickets.filter((t) => t.status === "CLOSED").length;

  const filtered = tickets.filter((t) => {
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      t.subject.toLowerCase().includes(q) ||
      (t.orderNo ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            我的售后工单
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            每日 09:00 - 24:00 工程师在线答疑处理（平均 15 分钟响应）；需要远程装机可直接扫码预约。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/remote-setup"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 text-xs font-semibold text-[#09090b] hover:border-black/25 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-100"
          >
            <QrCode className="h-3.5 w-3.5" />
            扫码远程更快
          </Link>
          <Link href="/tickets/new">
            <Button size="sm" className="rounded-full">
              <Plus className="h-3.5 w-3.5" />
              新建工单
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      {tickets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
          <div className="flex flex-wrap gap-1">
            {(
              [
                { key: "all", label: `全部 (${tickets.length})` },
                { key: "OPEN", label: `待处理 (${openCount})` },
                { key: "REPLIED", label: `已回复 (${repliedCount})` },
                { key: "CLOSED", label: `已关闭 (${closedCount})` },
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

          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="搜索标题或订单号..."
              className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>
        </div>
      )}

      {/* Tickets Feed */}
      {filtered.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f2ec] text-[#09090b] dark:bg-white/10 dark:text-white">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#09090b] dark:text-white">
              {tickets.length === 0 ? "暂无售后工单记录" : "当前筛选下暂无工单"}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              如遇卡密兑换问题、代充催单或客户端报错，可随时新建工单或扫码预约工程师远程调试。
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Link
              href="/remote-setup"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#faf9f6] px-4 text-xs font-semibold text-[#09090b] dark:border-white/12 dark:bg-white/[0.05] dark:text-white"
            >
              <Headphones className="h-3.5 w-3.5" />
              免费 1v1 远程协助
            </Link>
            <Link
              href="/tickets/new"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#09090b] px-5 text-xs font-bold text-white dark:bg-white dark:text-[#09090b]"
            >
              提交新工单
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((t) => (
            <Card key={t.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] bg-[#faf9f6] px-5 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                    {t.subject}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
                    {t.orderNo && <span>关联订单：{t.orderNo}</span>}
                    {t.updatedAtLabel && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {t.updatedAtLabel}
                      </span>
                    )}
                  </div>
                </div>
                <Badge
                  variant={
                    t.status === "REPLIED"
                      ? "green"
                      : t.status === "CLOSED"
                        ? "default"
                        : "orange"
                  }
                >
                  {t.status}
                </Badge>
              </div>

              <div className="p-5 space-y-3">
                {t.messages.map((m) => {
                  const isUser = m.authorType === "USER";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                    >
                      <span className="mb-1 px-1 font-mono text-[10px] text-zinc-400">
                        {isUser ? "我" : "客服回复"} ·{" "}
                        {m.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                          isUser
                            ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                            : "border border-emerald-500/25 bg-emerald-500/[0.08] text-[#09090b] dark:text-zinc-100"
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>

              {t.status !== "CLOSED" && (
                <div className="flex gap-2 border-t border-black/[0.06] bg-[#faf9f6] px-5 py-3.5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                  <Input
                    placeholder="继续回复..."
                    value={replyText[t.id] ?? ""}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                  />
                  <Button
                    size="sm"
                    onClick={() => void sendReply(t.id)}
                    disabled={sending === t.id}
                  >
                    <Send className="h-3.5 w-3.5" />
                    发送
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
