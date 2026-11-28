"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge, Button, Card, Textarea } from "@/components/ui/primitives";

interface CardItem {
  id: string;
  content: string;
  status: "AVAILABLE" | "LOCKED" | "SOLD";
  sku: { name: string; product: { name: string } };
  order: { orderNo: string } | null;
}

interface SkuOption {
  id: string;
  label: string;
}

const SELECT_CLS =
  "h-10 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-xs font-semibold text-[var(--foreground)] outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100";

function maskCard(val: string) {
  if (val.length <= 10) return "••••••••";
  return `${val.slice(0, 6)}••••••${val.slice(-4)}`;
}

export default function AdminCardsPage() {
  const [skus, setSkus] = React.useState<SkuOption[]>([]);
  const [skuId, setSkuId] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [rawText, setRawText] = React.useState("");
  const [showImport, setShowImport] = React.useState(false);
  const [cards, setCards] = React.useState<CardItem[]>([]);
  const [revealIds, setRevealIds] = React.useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function flash(msg: string, isErr = false) {
    if (isErr) {
      setError(msg);
      setNotice("");
    } else {
      setNotice(msg);
      setError("");
      setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 3500);
    }
  }

  const reload = React.useCallback(async (targetSkuId: string) => {
    const cRes = await fetch(`/api/admin/cards${targetSkuId ? `?skuId=${targetSkuId}` : ""}`);
    if (cRes.ok) {
      const cData = await cRes.json();
      setCards(cData.items);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/products"),
      fetch(`/api/admin/cards${skuId ? `?skuId=${skuId}` : ""}`),
    ]).then(async ([pRes, cRes]) => {
      if (!active) return;
      if (pRes.ok) {
        const pData = await pRes.json();
        const opts: SkuOption[] = [];
        for (const p of pData.items) {
          if (p.deliveryType === "CARD") {
            for (const s of p.skus) {
              opts.push({ id: s.id, label: `${p.name} - ${s.name}` });
            }
          }
        }
        setSkus(opts);
        if (!skuId && opts[0]) setSkuId(opts[0].id);
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        setCards(cData.items);
      }
    });
    return () => {
      active = false;
    };
  }, [skuId]);

  const pendingLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean).length;

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!skuId || !rawText.trim()) return flash("请先选择目标 SKU 并粘贴卡密", true);
    const res = await fetch("/api/admin/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skuId, rawText }),
    });
    const d = await res.json();
    if (res.ok) {
      flash(`导入完成：成功新增 ${d.inserted} 条卡密，自动去重跳过 ${d.duplicatesSkipped} 条`);
      setRawText("");
      setShowImport(false);
      void reload(skuId);
    } else {
      flash(d.error || "导入失败", true);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => setRawText((prev) => (prev ? `${prev}\n${txt}` : txt)));
  }

  async function deleteCard(id: string) {
    if (!window.confirm("确定删除这条未售卡密吗？")) return;
    const res = await fetch(`/api/admin/cards/${id}`, { method: "DELETE" });
    if (res.ok) {
      flash("卡密已删除");
      void reload(skuId);
    }
  }

  async function copyCard(c: CardItem) {
    try {
      await navigator.clipboard.writeText(c.content);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId((p) => (p === c.id ? null : p)), 1500);
    } catch {
      // ignore
    }
  }

  const availCount = cards.filter((c) => c.status === "AVAILABLE").length;
  const soldCount = cards.filter((c) => c.status === "SOLD").length;
  const lockedCount = cards.filter((c) => c.status === "LOCKED").length;

  const filtered = cards.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      c.content.toLowerCase().includes(q) ||
      (c.order?.orderNo ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">卡密库存库</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            按 SKU 精准管理现货卡密、TXT 批量去重导入、掩码安全查阅与一键导出备份。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/api/admin/cards/export${skuId ? `?skuId=${skuId}` : ""}`}>
            <Button size="sm" variant="outline">
              <Download className="h-3.5 w-3.5" />
              导出可用 TXT
            </Button>
          </a>
          <Button size="sm" onClick={() => setShowImport((v) => !v)}>
            <Plus className="h-3.5 w-3.5" />
            {showImport ? "收起导入" : "批量导入卡密"}
          </Button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">当前 SKU 总卡密</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{cards.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">可用现货 (AVAILABLE)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {availCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">已售出 (SOLD)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{soldCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-semibold text-zinc-500">锁定中 (LOCKED)</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums">{lockedCount}</p>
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

      {/* Batch Import Panel */}
      {showImport && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold">批量导入新卡密（自动去重）</p>
              <p className="text-[11px] text-zinc-500">
                每行一条卡密或账号凭证，支持直接粘贴或上传 `.txt` 文本文件。
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 py-2 text-xs font-semibold text-[#09090b] hover:border-black/25 cursor-pointer dark:border-white/12 dark:bg-white/[0.05] dark:text-white">
              <Upload className="h-3.5 w-3.5" />
              从 TXT 文件导入
              <input type="file" accept=".txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
          <form onSubmit={handleImport} className="space-y-3">
            <Textarea
              rows={5}
              className="font-mono text-xs"
              placeholder="每行一条卡密，例如：&#10;GPT-1M-XXXX-0001&#10;GPT-1M-XXXX-0002"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs text-zinc-500">
                待导入有效行数：<strong>{pendingLines}</strong> 条
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowImport(false)}>
                  取消
                </Button>
                <Button type="submit" disabled={pendingLines === 0}>
                  确认导入 {pendingLines > 0 ? `(${pendingLines} 条)` : ""}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* SKU Selector + Status Tabs + Search */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-zinc-500">目标商品规格：</span>
            <select
              className={SELECT_CLS}
              value={skuId}
              onChange={(e) => setSkuId(e.target.value)}
            >
              {skus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="搜索卡密内容或关联订单号..."
              className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.07]">
          {(
            [
              { key: "all", label: `全部 (${cards.length})` },
              { key: "AVAILABLE", label: `可用现货 (${availCount})` },
              { key: "SOLD", label: `已售出 (${soldCount})` },
              { key: "LOCKED", label: `锁定中 (${lockedCount})` },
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
      </Card>

      {/* Cards Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-5 py-3">卡密内容</th>
                <th className="px-4 py-3">所属规格</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">关联订单</th>
                <th className="px-5 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-400">
                    <KeyRound className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    暂无符合条件的卡密
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const visible = Boolean(revealIds[c.id]);
                  return (
                    <tr
                      key={c.id}
                      className="transition-colors hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-[#09090b] dark:text-zinc-100">
                        {visible ? c.content : maskCard(c.content)}
                      </td>
                      <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                        {c.sku.product.name} · {c.sku.name}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            c.status === "AVAILABLE"
                              ? "green"
                              : c.status === "LOCKED"
                                ? "orange"
                                : "default"
                          }
                        >
                          {c.status === "AVAILABLE"
                            ? "现货"
                            : c.status === "SOLD"
                              ? "已售"
                              : "锁定"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-zinc-500">
                        {c.order?.orderNo ?? "-"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealIds((p) => ({ ...p, [c.id]: !p[c.id] }))
                            }
                            title={visible ? "隐藏明文" : "查看明文"}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-500 hover:text-[#09090b] cursor-pointer dark:border-white/10"
                          >
                            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyCard(c)}
                            title="复制卡密"
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-500 hover:text-[#09090b] cursor-pointer dark:border-white/10"
                          >
                            {copiedId === c.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {c.status === "AVAILABLE" && (
                            <button
                              type="button"
                              onClick={() => void deleteCard(c.id)}
                              title="删除卡密"
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-400 hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-white/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
