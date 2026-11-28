"use client";

import * as React from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Coins,
  Copy,
  Download,
  FileText,
  Lock,
  Share2,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

export function AffiliateClient({
  affCode,
  appUrl,
  effectiveRate = 0.1,
  freezeDays = 7,
  availableBalance,
  frozenAmount,
  withdrawnAmount,
  referralCount,
  minWithdrawAmount,
  commissions,
  withdrawals,
}: {
  affCode: string;
  appUrl: string;
  effectiveRate?: number;
  freezeDays?: number;
  availableBalance: string;
  frozenAmount: string;
  withdrawnAmount: string;
  referralCount: number;
  minWithdrawAmount: number;
  commissions: Array<{
    id: string;
    orderNo: string;
    rate: string;
    amount: string;
    status: string;
    unfreezeAt: string;
    createdAt: string;
  }>;
  withdrawals: Array<{
    id: string;
    amount: string;
    alipayAccount: string;
    realName: string;
    status: string;
    adminNote: string | null;
    createdAt: string;
  }>;
}) {
  const router = useRouter();
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [commFilter, setCommFilter] = React.useState<"all" | "FROZEN" | "AVAILABLE" | "CANCELLED">(
    "all"
  );
  const [amount, setAmount] = React.useState("");
  const [alipayAccount, setAlipayAccount] = React.useState("");
  const [realName, setRealName] = React.useState("");
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const shareUrl = `${appUrl.replace(/\/+$/, "")}/?aff=${affCode}`;
  const sharePitch = `推荐一个超级省心的 AI 会员与开发基建商店「瞳瞳 super shop」：支持 Claude 5.5、Codex GPT-6.2 Astra、ChatGPT Plus/Team、住宅 IP 与 New-API 算力，卡密秒发还免费送 1v1 远程装机！新人下单用码 WELCOME10 立享 9 折：\n${shareUrl}`;

  React.useEffect(() => {
    QRCode.toDataURL(shareUrl, { width: 180, margin: 1, color: { dark: "#09090b", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/user/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, alipayAccount, realName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "申请失败");
        return;
      }
      setAmount("");
      setNotice("提现申请已提交，客服审核后将打款至您的支付宝账户。");
      router.refresh();
    } catch {
      setError("网络错误");
    } finally {
      setLoading(false);
    }
  }

  const filteredCommissions = commissions.filter((c) => {
    if (commFilter === "all") return true;
    return c.status === commFilter;
  });

  const canFillAll = Number(availableBalance) >= minWithdrawAmount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            推广返佣中心
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            邀请好友注册即永久绑定上下级关系，每笔订单享 {(effectiveRate * 100).toFixed(0)}% 实时分成，过 {freezeDays} 天解冻后可提现支付宝。
          </p>
        </div>
        <Badge variant="default">当前返佣比例 {(effectiveRate * 100).toFixed(0)}%</Badge>
      </div>

      {/* Partner Share Hero Card (Readonly URL must stay first input[readonly]) */}
      <Card className="overflow-hidden bg-gradient-to-br from-white via-[#fbfaf7] to-[#f2eee6] p-6 dark:from-[#141722] dark:via-[#10121b] dark:to-[#0a0c12]">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-3.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#09090b] px-3 py-1 text-[10px] font-bold text-white dark:bg-white dark:text-[#09090b]">
                <Sparkles className="h-3 w-3 text-[#f5c396]" />
                我的专属推广链接
              </span>
              <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-300">
                邀请码：{affCode}
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input readOnly value={shareUrl} className="font-mono text-xs bg-white dark:bg-white/[0.06]" />
              <div className="flex gap-2 shrink-0">
                <Button variant="default" onClick={() => void copy("link", shareUrl)}>
                  {copiedKey === "link" ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
                      已复制链接
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      复制链接
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={() => void copy("pitch", sharePitch)}>
                  {copiedKey === "pitch" ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" />
                      已复制文案
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4" />
                      复制推荐文案
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Share2 className="h-3.5 w-3.5" />
                30 天 Cookie 归因追踪
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" />
                订单完成后冻结 {freezeDays} 天保障期自动解冻
              </span>
            </div>
          </div>

          {qrDataUrl && (
            <div className="flex flex-col items-center gap-2 shrink-0 rounded-2xl border border-black/[0.08] bg-white p-3 shadow-xs dark:border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="Affiliate QR" className="h-28 w-28 rounded-lg" />
              <a
                href={qrDataUrl}
                download={`affiliate-${affCode}.png`}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 hover:text-[#09090b]"
              >
                <Download className="h-3 w-3" />
                保存推广二维码
              </a>
            </div>
          )}
        </div>
      </Card>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>可提现余额</span>
            <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            ¥{availableBalance}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>冻结中佣金</span>
            <Lock className="h-4 w-4 text-[#D97757]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
            ¥{frozenAmount}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>累计已提现</span>
            <Coins className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
            ¥{withdrawnAmount}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>已绑定下级用户</span>
            <Users className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold tabular-nums text-[#09090b] dark:text-white">
            {referralCount} 人
          </p>
        </Card>
      </div>

      {/* Withdrawal Form Card (Exact placeholders preserved) */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#09090b] dark:text-white" />
            <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">
              申请提现到支付宝（最低 ¥{minWithdrawAmount}）
            </h2>
          </div>
          {canFillAll && (
            <button
              type="button"
              onClick={() => setAmount(availableBalance)}
              className="rounded-full border border-black/[0.09] bg-[#faf9f6] px-3 py-1 text-[11px] font-semibold text-[#09090b] hover:border-[#09090b] cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-200"
            >
              全部提现 ¥{availableBalance}
            </button>
          )}
        </div>

        <form onSubmit={handleWithdraw} className="grid gap-3 sm:grid-cols-4">
          <Input
            type="number"
            step="0.01"
            min={minWithdrawAmount}
            required
            placeholder="提现金额"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input
            required
            placeholder="支付宝账号"
            value={alipayAccount}
            onChange={(e) => setAlipayAccount(e.target.value)}
          />
          <Input
            required
            placeholder="真实姓名"
            value={realName}
            onChange={(e) => setRealName(e.target.value)}
          />
          <Button type="submit" disabled={loading}>
            {loading ? "提交中..." : "提交申请"}
          </Button>
        </form>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </Card>

      {/* Commission & Withdrawal History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">佣金明细</h2>
            <div className="flex gap-1">
              {(
                [
                  { key: "all", label: "全部" },
                  { key: "FROZEN", label: "冻结" },
                  { key: "AVAILABLE", label: "已解冻" },
                  { key: "CANCELLED", label: "已冲正" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setCommFilter(t.key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    commFilter === t.key
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCommissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-black/[0.08] py-10 text-center text-xs text-zinc-400 dark:border-white/10">
              暂无佣金记录，复制上方推广链接分享给好友即可开始赚取返佣
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {filteredCommissions.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-black/[0.05] bg-[#faf9f6] px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
                >
                  <div>
                    <p className="font-mono font-bold text-[#09090b] dark:text-white">{c.orderNo}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      比例 {(Number(c.rate) * 100).toFixed(0)}% · 解冻 {c.unfreezeAt.slice(0, 10)}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                      +¥{c.amount}
                    </p>
                    <Badge
                      variant={
                        c.status === "AVAILABLE"
                          ? "green"
                          : c.status === "CANCELLED"
                            ? "danger"
                            : "orange"
                      }
                    >
                      {c.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#09090b] dark:text-white">提现记录</h2>
          {withdrawals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-black/[0.08] py-10 text-center text-xs text-zinc-400 dark:border-white/10">
              暂无提现记录，可提现余额满 ¥{minWithdrawAmount} 即可提交支付宝打款申请
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-black/[0.05] bg-[#faf9f6] px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
                >
                  <div>
                    <p className="font-semibold text-[#09090b] dark:text-white">
                      {w.alipayAccount} <span className="text-zinc-500">({w.realName})</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                      {w.createdAt.slice(0, 10)}
                    </p>
                    {w.adminNote && (
                      <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                        {w.adminNote}
                      </p>
                    )}
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-mono text-sm font-extrabold text-[#09090b] dark:text-white">
                      ¥{w.amount}
                    </p>
                    <Badge
                      variant={
                        w.status === "PAID"
                          ? "green"
                          : w.status === "REJECTED"
                            ? "danger"
                            : "orange"
                      }
                    >
                      {w.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
