"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Check,
  Copy,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface UserSeatItem {
  id: string;
  status: string;
  productName: string;
  productSlug: string;
  orderNo: string;
  username: string;
  password: string;
  extraInfo: string | null;
  startAtLabel: string;
  endAtIso: string | null;
  endAtLabel: string;
}

export function UserSeatsClient({ seats }: { seats: UserSeatItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"all" | "ACTIVE" | "EXPIRED">("all");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(t);
  }, []);

  async function copy(key: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  }

  function refreshSeats() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  }

  const activeCount = seats.filter((s) => s.status === "ACTIVE").length;
  const expiredCount = seats.filter((s) => s.status === "EXPIRED").length;

  const filtered = seats.filter((s) => {
    if (filter === "all") return true;
    return s.status === filter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/[0.08] px-3 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            LIVE CREDENTIALS SYNC · 后台改密秒级同步
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            我的共享座位（实时密码）
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            如遇账号定期轮换密码，点击右上角「刷新同步密码」即可立刻查看最新可用账密，支持到期前一键原座续费。
          </p>
        </div>

        <Button size="sm" variant="outline" onClick={refreshSeats} disabled={refreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          刷新同步密码
        </Button>
      </div>

      {/* Filter Bar */}
      {seats.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-black/[0.08] bg-white p-2 w-fit dark:border-white/10 dark:bg-[#10121a]">
          {(
            [
              { key: "all", label: `全部座位 (${seats.length})` },
              { key: "ACTIVE", label: `生效中 (${activeCount})` },
              { key: "EXPIRED", label: `已到期 (${expiredCount})` },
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
      )}

      {/* Seats List Container MUST remain div.space-y-4 with Card direct children for E2E targeting */}
      {filtered.length === 0 ? (
        <Card className="p-8 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f2ec] text-[#09090b] dark:bg-white/10 dark:text-white">
              <Users className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <p className="text-base font-extrabold text-[#09090b] dark:text-white">
                {seats.length === 0 ? "暂无使用中的共享拼车座位" : "当前筛选下暂无座位记录"}
              </p>
              <p className="max-w-lg text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                购买 ChatGPT Team 拼车席位后，系统将自动从活跃账号池分配独立工位，实时密码与到期时间全天候在此同步展示。
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-black/[0.06] bg-[#faf9f6] p-3.5 space-y-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <p className="font-bold flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                实时改密秒同步
              </p>
              <p className="text-[11px] text-zinc-500">管理员换密后前台即刻可见，告别失联断档。</p>
            </div>
            <div className="rounded-2xl border border-black/[0.06] bg-[#faf9f6] p-3.5 space-y-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <p className="font-bold flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5" />
                到期前 3 天提醒
              </p>
              <p className="text-[11px] text-zinc-500">自动邮件通知续费，一键原座延长保留记录。</p>
            </div>
            <div className="rounded-2xl border border-black/[0.06] bg-[#faf9f6] p-3.5 space-y-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                免费远程防风控
              </p>
              <p className="text-[11px] text-zinc-500">支持免费远程指导配置隔离浏览器环境。</p>
            </div>
          </div>

          <div className="flex justify-center">
            <Link
              href="/products/chatgpt-team-shared"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#09090b] px-6 text-xs font-bold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090b]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              立即选购 Team 拼车席位
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((seat) => {
            const daysLeft =
              nowMs !== null && seat.endAtIso
                ? Math.max(0, Math.ceil((new Date(seat.endAtIso).getTime() - nowMs) / (24 * 60 * 60 * 1000)))
                : null;
            const pct =
              daysLeft !== null
                ? Math.max(4, Math.min(100, Math.round((daysLeft / 30) * 100)))
                : 0;

            return (
              <Card key={seat.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-extrabold text-[#09090b] dark:text-white">
                        {seat.productName}
                      </h2>
                      <Badge variant={seat.status === "ACTIVE" ? "green" : "orange"}>
                        {seat.status}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      订单号：{seat.orderNo}
                    </p>
                  </div>

                  {daysLeft !== null && (
                    <span className="rounded-full border border-black/[0.08] bg-[#faf9f6] px-3 py-1 font-mono text-[11px] font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100">
                      {daysLeft > 0 ? `剩余 ${daysLeft} 天` : "已到期"}
                    </span>
                  )}
                </div>

                {seat.status === "ACTIVE" && (
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0d13] p-4 sm:p-5 font-mono text-xs space-y-2.5 text-zinc-100">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                      <span className="truncate">
                        账号：<strong className="text-white">{seat.username}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void copy(`u-${seat.id}`, seat.username)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-sans font-semibold text-white hover:bg-white/20 cursor-pointer"
                      >
                        {copiedKey === `u-${seat.id}` ? (
                          <>
                            <Check className="h-3 w-3 text-[#24D1A5]" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            复制账号
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                      <span className="truncate">
                        当前密码：<strong className="text-[#24D1A5]">{seat.password}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void copy(`p-${seat.id}`, seat.password)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-sans font-semibold text-white hover:bg-white/20 cursor-pointer"
                      >
                        {copiedKey === `p-${seat.id}` ? (
                          <>
                            <Check className="h-3 w-3 text-[#24D1A5]" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            复制密码
                          </>
                        )}
                      </button>
                    </div>

                    {seat.extraInfo && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 font-sans text-xs text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{seat.extraInfo}</span>
                      </div>
                    )}
                  </div>
                )}

                {daysLeft !== null && (
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#09090b] transition-all dark:bg-white"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.05] pt-3 text-xs text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
                  <span>到期时间：{seat.endAtLabel}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/remote-setup?orderNo=${seat.orderNo}`}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] px-3 text-[11px] font-semibold text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:text-zinc-300"
                    >
                      <QrCode className="h-3 w-3" />
                      免费远程配置
                    </Link>
                    {(seat.status === "ACTIVE" || seat.status === "EXPIRED") && (
                      <Link href={`/products/${seat.productSlug}?renewSeatId=${seat.id}`}>
                        <Button size="sm" variant="default">
                          续费延长
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
