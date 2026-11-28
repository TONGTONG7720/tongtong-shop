"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  Copy,
  Check,
  Clock,
  ExternalLink,
  Lock,
  RefreshCw,
  Terminal,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  MonitorSmartphone,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface OrderViewData {
  orderNo: string;
  status: string;
  deliveryType: string;
  productSnapshot: {
    productName?: string;
    productNameEn?: string;
    skuName?: string;
    skuNameEn?: string;
  };
  quantity: number;
  unitPrice: string;
  discountAmount: string;
  totalAmount: string;
  payChannel: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  canSeeSecret: boolean;
  deliveryContent: string | null;
  receipt: string | null;
  sharedSeats: Array<{
    id: string;
    status: string;
    startAt: string | null;
    endAt: string | null;
    username: string;
    password: string;
    extraInfo: string | null;
  }>;
}

export function OrderDetailClient({ initial }: { initial: OrderViewData }) {
  const t = useTranslations("order");
  const [order, setOrder] = React.useState<OrderViewData>(initial);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number | null>(null);
  const [syncing, setSyncing] = React.useState(false);

  const shouldPoll = ["PENDING", "PAID", "PROCESSING"].includes(order.status);

  async function syncNow() {
    setSyncing(true);
    try {
      const res = await fetch(`/api/orders/${order.orderNo}?sync=1`, { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as OrderViewData;
        setOrder(next);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setSyncing(false);
    }
  }

  React.useEffect(() => {
    if (!shouldPoll) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order.orderNo}`, { cache: "no-store" });
        if (res.ok) {
          const next = (await res.json()) as OrderViewData;
          setOrder(next);
        }
      } catch {
        // Ignore polling errors
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [order.orderNo, shouldPoll]);

  React.useEffect(() => {
    if (order.status !== "PENDING") return;
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const tmr = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(init);
      clearInterval(tmr);
    };
  }, [order.status]);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  const remainingSec =
    nowMs === null
      ? 0
      : Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;

  const payHref =
    order.payChannel === "mock"
      ? `/pay/mock/${order.orderNo}`
      : order.payChannel.startsWith("usdt_")
        ? `/pay/crypto/${order.orderNo}`
        : `/api/pay/yipay/start/${order.orderNo}`;

  const stepIndex =
    order.status === "COMPLETED"
      ? 3
      : order.status === "PROCESSING" || order.status === "PAID"
        ? 2
        : order.status === "PENDING"
          ? 1
          : 0;

  const steps = ["创建订单", "确认支付", "自动交付 / 开通", "交易完成"];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10 space-y-5 sm:space-y-6">
      {/* Visual 4-Step Progress Bar */}
      <Card className="p-4 sm:p-5">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {steps.map((label, idx) => {
            const done = idx <= stepIndex;
            return (
              <div key={label} className="space-y-2 text-center">
                <div className="relative flex items-center justify-center">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                      done
                        ? "border-[#10A37F] bg-[#10A37F]/20 text-emerald-700 dark:text-[#1CC99E]"
                        : "border-[var(--border)] bg-[var(--background)]/50 text-[var(--muted-foreground)]"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                </div>
                <p
                  className={`text-[10px] sm:text-[11px] leading-tight font-medium ${
                    done ? "text-[var(--foreground)]" : "text-[var(--muted-foreground)]"
                  }`}
                >
                  {label}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--muted)]/30 px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--muted-foreground)]">
              {t("orderNo")}
            </p>
            <h1 className="mt-0.5 break-all font-mono text-base sm:text-xl font-bold tracking-tight">
              {order.orderNo}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {shouldPoll && <RefreshCw className="h-4 w-4 animate-spin text-[var(--primary)]" />}
            <Badge
              variant={
                order.status === "COMPLETED"
                  ? "green"
                  : order.status === "FAILED" || order.status === "EXPIRED"
                    ? "danger"
                    : "orange"
              }
            >
              {order.status}
            </Badge>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          <div className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--background)]/45 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[var(--muted-foreground)]">商品规格</p>
              <p className="mt-1 font-semibold">
                {order.productSnapshot.productName} · {order.productSnapshot.skuName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--muted-foreground)]">数量与实付金额</p>
              <p className="mt-1 font-mono font-bold text-lg text-[var(--primary)]">
                ¥{order.totalAmount}{" "}
                <span className="text-xs font-normal text-[var(--muted-foreground)]">
                  (× {order.quantity})
                </span>
              </p>
            </div>
          </div>

          {order.status === "PENDING" && (
            <div className="rounded-2xl border border-[#D97757]/40 bg-gradient-to-r from-[#D97757]/15 to-transparent p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm">
                <Clock className="h-5 w-5 shrink-0 text-[#c25b38] dark:text-[#E58A6C]" />
                <span>
                  {t("expiresIn")}:{" "}
                  <strong className="font-mono text-base">
                    {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                  </strong>
                </span>
              </div>
              <div className="flex w-full sm:w-auto flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                {order.payChannel !== "mock" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={syncing}
                    onClick={() => void syncNow()}
                  >
                    <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? "同步查单中..." : "我已付款，刷新状态"}
                  </Button>
                )}
                <a href={payHref} className="w-full sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto">
                    {t("payNow")}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
              </div>
            </div>
          )}

          {order.status === "PROCESSING" && (
            <div className="rounded-2xl border border-[#D97757]/30 bg-[#D97757]/10 p-5 text-sm space-y-1">
              <p className="font-semibold text-[#c25b38] dark:text-[#E58A6C]">订单正在履约处理中</p>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                {order.deliveryType === "MANUAL"
                  ? "我们已收到您的付款，客服或上游供应商正在为您开通，完成后将自动更新回执并发送邮件通知。"
                  : "系统正在实时生成兑换码，页面每 3 秒自动刷新最新结果..."}
              </p>
            </div>
          )}

          {!order.canSeeSecret && order.status !== "PENDING" && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-amber-800 dark:text-amber-300">
                <Lock className="h-4 w-4 shrink-0" />
                <span>{t("needVerify")}</span>
              </div>
              <Link href={`/query?orderNo=${order.orderNo}`}>
                <Button size="sm" variant="outline">
                  {t("goQuery")}
                </Button>
              </Link>
            </div>
          )}

          {order.canSeeSecret && order.deliveryContent && (
            <div className="overflow-hidden rounded-2xl border border-[#10A37F]/35 bg-[#090b11] text-zinc-100 shadow-lg">
              <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300">
                  <Terminal className="h-3.5 w-3.5 text-[#10A37F]" />
                  {t("deliveryContent")}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyText("delivery", order.deliveryContent!)}
                >
                  {copiedKey === "delivery" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10A37F]" />
                      {t("copied")}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      {t("copy")}
                    </>
                  )}
                </Button>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-xs text-emerald-300 whitespace-pre-wrap leading-relaxed">
                {order.deliveryContent}
              </pre>
            </div>
          )}

          {order.canSeeSecret && order.receipt && (
            <div className="rounded-2xl border border-[#10A37F]/35 bg-[#10A37F]/10 p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-[#1CC99E]">
                <CheckCircle2 className="h-4 w-4" />
                <span>{t("receipt")}</span>
              </div>
              <p className="text-sm text-[var(--foreground)]">{order.receipt}</p>
            </div>
          )}

          {order.canSeeSecret && order.sharedSeats.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-[#10A37F]" />
                <span>{t("sharedCredentials")}</span>
              </div>
              {order.sharedSeats.map((seat) => (
                <div
                  key={seat.id}
                  className="overflow-hidden rounded-2xl border border-[#10A37F]/35 bg-[#090b11] p-5 font-mono text-xs space-y-3 text-zinc-100"
                >
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                    <span className="truncate">
                      <span className="text-zinc-400">{t("username")}: </span>
                      <strong>{seat.username}</strong>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyText(`u-${seat.id}`, seat.username)}
                    >
                      {copiedKey === `u-${seat.id}` ? (
                        <Check className="h-3.5 w-3.5 text-[#10A37F]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                    <span className="truncate">
                      <span className="text-zinc-400">{t("password")}: </span>
                      <strong className="text-[#1CC99E]">{seat.password}</strong>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyText(`p-${seat.id}`, seat.password)}
                    >
                      {copiedKey === `p-${seat.id}` ? (
                        <Check className="h-3.5 w-3.5 text-[#10A37F]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-400">
                    <span>
                      {t("seatExpiry")}: {seat.endAt ? seat.endAt.slice(0, 10) : "-"}
                    </span>
                    <Badge variant="green">{seat.status}</Badge>
                  </div>
                  {seat.extraInfo && (
                    <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-amber-300">
                      {seat.extraInfo}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Free 1v1 Remote Setup Concierge CTA */}
          <div className="rounded-2xl border border-black/10 bg-[#0b0d13] p-5 text-white flex flex-wrap items-center justify-between gap-4 dark:border-white/15">
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
                <MonitorSmartphone className="h-5 w-5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">不会自己配置环境？免费预约 1 对 1 远程安装调试</p>
                <p className="text-xs text-zinc-400">
                  点击跳转扫码加好友（自动带入当前订单号），工程师免费帮您装好并测试可用
                </p>
              </div>
            </div>
            <Link
              href={`/remote-setup?orderNo=${order.orderNo}`}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-[#09090b] hover:bg-zinc-200 transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              扫码预约免费搭建
            </Link>
          </div>

          <div className="flex justify-end border-t border-[var(--border)] pt-4">
            <Link href={`/tickets/new?orderNo=${order.orderNo}`}>
              <Button size="sm" variant="ghost">
                {t("openTicket")}
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
