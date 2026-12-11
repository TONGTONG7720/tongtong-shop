"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface QrCashierProps {
  orderNo: string;
  productTitle: string;
  totalCny: string;
  payAmount: string;
  offsetCents: number;
  channel: "alipay" | "wxpay";
  qrUrl: string;
  accountName: string;
  noticeText: string;
  expiresAt: string;
}

export function QrPayClient(props: QrCashierProps) {
  const router = useRouter();
  const [nowMs, setNowMs] = React.useState<number | null>(null);
  const [copiedAmount, setCopiedAmount] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [hint, setHint] = React.useState("");

  const isAlipay = props.channel === "alipay";
  const channelLabel = isAlipay ? "支付宝 · 自有经营码直收" : "微信支付 · 自有经营码直收";

  React.useEffect(() => {
    const initTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const secTimer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(secTimer);
    };
  }, []);

  const checkStatus = React.useCallback(
    async (manual = false) => {
      if (manual) {
        setChecking(true);
        setHint("");
      }
      try {
        const res = await fetch(`/api/orders/${props.orderNo}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { status?: string };
        if (data.status && data.status !== "PENDING") {
          router.replace(`/orders/${props.orderNo}`);
          router.refresh();
          return;
        }
        if (manual) {
          setHint("暂未检测到确认收款（扫码付款完成后通常 3～15 秒内自动放行，若由客服手动确认也会立即刷新）");
        }
      } catch {
        if (manual) setHint("网络请求失败，请稍后再试");
      } finally {
        if (manual) setChecking(false);
      }
    },
    [props.orderNo, router]
  );

  React.useEffect(() => {
    const poll = setInterval(() => {
      void checkStatus(false);
    }, 3000);
    return () => clearInterval(poll);
  }, [checkStatus]);

  function copyAmount() {
    navigator.clipboard.writeText(props.payAmount);
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 1800);
  }

  const remainingSec =
    nowMs === null
      ? 0
      : Math.max(0, Math.floor((new Date(props.expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const expired = nowMs !== null && remainingSec <= 0;

  return (
    <Card className="w-full max-w-lg p-4 sm:p-7 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                isAlipay
                  ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <QrCode className="h-4 w-4" />
            </span>
            <Badge variant={isAlipay ? "default" : "green"}>{channelLabel}</Badge>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            {isAlipay ? "支付宝扫码直付收银台" : "微信扫码直付收银台"}
          </h1>
          <p className="break-all font-mono text-xs text-zinc-500 dark:text-zinc-400">
            订单号：{props.orderNo} · {props.productTitle}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#faf9f6] px-3 py-1 font-mono text-xs font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100">
          <Clock className="h-3.5 w-3.5 text-[#D97757]" />
          <span>
            {expired
              ? "已超时"
              : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
          </span>
        </div>
      </div>

      {/* Unique Collision-Free Exact Amount Box */}
      <div className="rounded-2xl border border-emerald-500/30 bg-[#09090b] p-4 sm:p-5 text-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <span>请精确支付以下实付金额（系统按分位自动对账）</span>
          {props.offsetCents !== 0 && (
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
              原价 ¥{props.totalCny} · 已自动微调{" "}
              {props.offsetCents > 0 ? `+¥${(props.offsetCents / 100).toFixed(2)}` : `-¥${(Math.abs(props.offsetCents) / 100).toFixed(2)}`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-lg font-bold text-emerald-400">¥</span>
            <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight text-emerald-400">
              {props.payAmount}
            </span>
            <span className="font-mono text-xs font-bold text-zinc-400">CNY</span>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={copyAmount}>
            {copiedAmount ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                已复制金额
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                复制实付金额
              </>
            )}
          </Button>
        </div>
        <p className="text-[11px] leading-relaxed text-amber-300/95">
          重要：扫码后请务必核对并输入{" "}
          <strong className="text-white">精确金额 ¥{props.payAmount}</strong>
          （少付、多付或分两次转入将无法匹配订单）。
        </p>
      </div>

      {/* Business QR Image */}
      <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-5 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="rounded-2xl border border-black/[0.08] bg-white p-3 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={props.qrUrl}
            alt={isAlipay ? "Alipay Merchant QR Code" : "WeChat Merchant QR Code"}
            className="h-56 w-56 object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            直连店主{isAlipay ? "支付宝" : "微信"}账户
          </span>
          {props.accountName && (
            <span className="rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[11px] dark:border-white/10 dark:bg-white/[0.06]">
              核对收款方：{props.accountName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>
            手机用户可长按或截图保存上方二维码，打开{" "}
            <strong className="text-[#09090b] dark:text-white">
              {isAlipay ? "支付宝" : "微信"} 扫一扫 → 相册选取
            </strong>
          </span>
        </div>
      </div>

      {/* Anti-Risk Reminder */}
      <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {props.noticeText ||
            "请勿在转账备注中填写任何敏感商品词汇，系统通过实付金额精准识别订单；页面每 3 秒自动刷新状态。"}
        </span>
      </div>

      {hint && (
        <p className="rounded-xl border border-black/[0.08] bg-[#faf9f6] px-3.5 py-2.5 text-xs text-zinc-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300">
          {hint}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <Button
          type="button"
          className="w-full sm:flex-1"
          disabled={checking}
          onClick={() => void checkStatus(true)}
        >
          <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
          {checking ? "正在查询到账状态..." : "我已付款，立即检查状态"}
        </Button>
        <Link href={`/orders/${props.orderNo}`} className="w-full sm:w-auto">
          <Button type="button" variant="outline" className="w-full sm:w-auto">
            查看订单详情
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </Card>
  );
}
