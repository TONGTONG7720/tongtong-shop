"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Coins,
  Copy,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface CryptoCashierProps {
  orderNo: string;
  productTitle: string;
  totalCny: string;
  network: "usdt_trc20" | "usdt_bep20";
  cryptoAddress: string;
  cryptoAmount: string;
  cryptoRate: number;
  qrDataUrl: string;
  expiresAt: string;
}

export function CryptoPayClient(props: CryptoCashierProps) {
  const router = useRouter();
  const [nowMs, setNowMs] = React.useState<number | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<"address" | "amount" | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [hint, setHint] = React.useState("");

  const isTrc20 = props.network === "usdt_trc20";
  const networkLabel = isTrc20 ? "USDT · TRC20 (TRON 波场)" : "USDT · BEP20 (BNB Smart Chain)";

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
        const res = await fetch(
          `/api/orders/${props.orderNo}${manual ? "?sync=1" : ""}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { status?: string };
        if (data.status && data.status !== "PENDING") {
          router.replace(`/orders/${props.orderNo}`);
          router.refresh();
          return;
        }
        if (manual) {
          setHint("暂未检索到已确认转账（若刚转出，请等待区块确认 10~30 秒，页面会自动刷新）");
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
    }, 4000);
    return () => clearInterval(poll);
  }, [checkStatus]);

  function copyValue(key: "address" | "amount", text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  const remainingSec =
    nowMs === null
      ? 0
      : Math.max(0, Math.floor((new Date(props.expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;

  return (
    <Card className="w-full max-w-lg p-4 sm:p-7 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Coins className="h-4 w-4" />
            </span>
            <Badge variant={isTrc20 ? "green" : "orange"}>{networkLabel}</Badge>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            USDT 链上自动收银台
          </h1>
          <p className="break-all font-mono text-xs text-zinc-500 dark:text-zinc-400">
            订单号：{props.orderNo} · {props.productTitle}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#faf9f6] px-3 py-1 font-mono text-xs font-bold text-[#09090b] dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-100">
          <Clock className="h-3.5 w-3.5 text-[#D97757]" />
          <span>
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>
        </div>
      </div>

      {/* Exact Transfer Amount Box */}
      <div className="rounded-2xl border border-emerald-500/30 bg-[#09090b] p-4 sm:p-5 text-white space-y-3">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>请精确转账以下金额（含尾数识别码）</span>
          <span className="font-mono">
            ¥{props.totalCny} ÷ {props.cryptoRate}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-tight text-emerald-400">
              {props.cryptoAmount}
            </span>
            <span className="font-mono text-sm font-bold text-zinc-300">USDT</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void copyValue("amount", props.cryptoAmount)}
          >
            {copiedKey === "amount" ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                已复制金额
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                复制金额
              </>
            )}
          </Button>
        </div>
        <p className="text-[11px] leading-relaxed text-amber-300/95">
          注意：若从欧易/币安等交易所提币，请把提币手续费外算，务必保证{" "}
          <strong className="text-white">实际到账金额精确等于 {props.cryptoAmount} USDT</strong>
          ，少转或多转尾数将无法自动识别。
        </p>
      </div>

      {/* QR Code & Wallet Address */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-5 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="rounded-2xl border border-black/[0.08] bg-white p-2.5 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={props.qrDataUrl}
            alt="USDT Wallet QR Code"
            className="h-44 w-44 object-contain"
          />
        </div>

        <div className="w-full space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            <span>收款钱包地址（请核对网络为 {isTrc20 ? "TRC20" : "BEP20"}）</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              直入商户地址
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-black/[0.08] bg-white px-3 py-2.5 dark:border-white/10 dark:bg-[#0c0e15]">
            <code className="min-w-0 flex-1 break-all font-mono text-xs font-semibold text-[#09090b] dark:text-zinc-100">
              {props.cryptoAddress}
            </code>
            <button
              type="button"
              onClick={() => void copyValue("address", props.cryptoAddress)}
              className="shrink-0 rounded-lg border border-black/[0.08] bg-[#faf9f6] px-2.5 py-1.5 text-xs font-semibold text-[#09090b] hover:bg-black/5 cursor-pointer dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
            >
              {copiedKey === "address" ? "已复制" : "复制"}
            </button>
          </div>
        </div>
      </div>

      {/* Chain Mismatch Safety Notice */}
      <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          请仅通过{" "}
          <strong>{isTrc20 ? "TRON (TRC20)" : "BNB Smart Chain (BEP20)"}</strong> 网络转账 USDT，切勿转入 ERC20 或其他币种。页面每 4 秒自动监听链上到账并秒发卡密。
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
          {checking ? "正在查询区块..." : "我已完成转账，立即检测"}
        </Button>
        <Link href={`/orders/${props.orderNo}`} className="w-full sm:w-auto">
          <Button type="button" variant="outline" className="w-full sm:w-auto">
            查看订单
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </Card>
  );
}
