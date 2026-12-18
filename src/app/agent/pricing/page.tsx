"use client";

import * as React from "react";
import { Check, RotateCcw, Save, Search, Tags, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface PricingSkuRow {
  skuId: string;
  skuName: string;
  durationDays: number | null;
  platformRetailPrice: number;
  myPurchasePrice: number;
  subAgentPrice: number;
  superRetailPrice: number;
  subRetailPrice: number;
  savedSubAgentPrice: number | null;
  savedRetailPrice: number | null;
}

interface PricingProductGroup {
  productId: string;
  productName: string;
  slug: string;
  brand: string;
  deliveryType: string;
  categoryName: string;
  skus: PricingSkuRow[];
}

interface PricingResponse {
  role: "AGENT" | "SUPER_AGENT";
  hasSuperParent: boolean;
  rules: {
    subMarkupMode: "percent" | "fixed";
    subMarkupValue: number;
    retailMarkupMode: "percent" | "fixed";
    retailMarkupValue: number;
  };
  products: PricingProductGroup[];
}

export default function AgentPricingPage() {
  const [data, setData] = React.useState<PricingResponse | null>(null);
  const [searchQ, setSearchQ] = React.useState("");
  const [subMode, setSubMode] = React.useState<"percent" | "fixed">("percent");
  const [subVal, setSubVal] = React.useState("2");
  const [retailMode, setRetailMode] = React.useState<"percent" | "fixed">("percent");
  const [retailVal, setRetailVal] = React.useState("0");
  const [drafts, setDrafts] = React.useState<Record<string, { sub: string; retail: string }>>({});
  const [savingBatch, setSavingBatch] = React.useState(false);
  const [savingSkuId, setSavingSkuId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function applyLoaded(d: PricingResponse) {
    setData(d);
    setSubMode(d.rules.subMarkupMode);
    setSubVal(String(d.rules.subMarkupValue));
    setRetailMode(d.rules.retailMarkupMode);
    setRetailVal(String(d.rules.retailMarkupValue));

    const nextDrafts: Record<string, { sub: string; retail: string }> = {};
    for (const p of d.products) {
      for (const s of p.skus) {
        nextDrafts[s.skuId] = {
          sub: s.savedSubAgentPrice !== null ? String(s.savedSubAgentPrice) : "",
          retail: s.savedRetailPrice !== null ? String(s.savedRetailPrice) : "",
        };
      }
    }
    setDrafts(nextDrafts);
  }

  React.useEffect(() => {
    fetch("/api/agent/pricing")
      .then(async (r) => ({ ok: r.ok, d: await r.json() }))
      .then(({ ok, d }) => {
        if (ok) applyLoaded(d);
        else setError(d.error || "加载定价数据失败");
      })
      .catch(() => setError("网络错误"));
  }, []);

  function flash(msg: string, isErr = false) {
    if (isErr) {
      setError(msg);
      setNotice("");
    } else {
      setNotice(msg);
      setError("");
      setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 2800);
    }
  }

  async function saveBatchRules(e: React.FormEvent) {
    e.preventDefault();
    setSavingBatch(true);
    setError("");
    try {
      const res = await fetch("/api/agent/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "batch",
          subMarkupMode: subMode,
          subMarkupValue: Math.max(0, Number(subVal) || 0),
          retailMarkupMode: retailMode,
          retailMarkupValue: Math.max(0, Number(retailVal) || 0),
        }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "保存失败", true);
      applyLoaded(d);
      flash("统一加价规则已保存并即时生效");
    } finally {
      setSavingBatch(false);
    }
  }

  async function saveSkuOverride(sku: PricingSkuRow) {
    const draft = drafts[sku.skuId] ?? { sub: "", retail: "" };
    const subNum = draft.sub.trim() ? Number(draft.sub.trim()) : null;
    const retailNum = draft.retail.trim() ? Number(draft.retail.trim()) : null;

    if (subNum !== null && (!Number.isFinite(subNum) || subNum <= 0)) {
      return flash("请输入有效的子代理价格", true);
    }
    if (retailNum !== null && (!Number.isFinite(retailNum) || retailNum <= 0)) {
      return flash("请输入有效的零售挂牌价", true);
    }

    setSavingSkuId(sku.skuId);
    try {
      const res = await fetch("/api/agent/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sku",
          skuId: sku.skuId,
          ...(data?.role === "SUPER_AGENT" ? { subAgentPrice: subNum } : {}),
          retailPrice: retailNum,
        }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "保存单品价格失败", true);
      applyLoaded(d);
      flash(`已保存「${sku.skuName}」专属定价`);
    } finally {
      setSavingSkuId(null);
    }
  }

  async function resetSku(sku: PricingSkuRow) {
    setSavingSkuId(sku.skuId);
    try {
      const res = await fetch("/api/agent/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_sku", skuId: sku.skuId }),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "重置失败", true);
      applyLoaded(d);
      flash(`已将「${sku.skuName}」恢复为统一加价规则`);
    } finally {
      setSavingSkuId(null);
    }
  }

  if (!data) {
    return (
      <Card className="p-6 text-sm text-zinc-500">
        {error || "正在加载代理商品目录..."}
      </Card>
    );
  }

  const isSuper = data.role === "SUPER_AGENT";
  const q = searchQ.trim().toLowerCase();
  const filteredProducts = data.products.filter((p) => {
    if (!q) return true;
    return (
      p.productName.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q) ||
      p.skus.some((s) => s.skuName.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">代理分级定价工作台</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {isSuper
            ? "您的拿货底价已自动叠加 VIP 折让。可在下方统一设置或单品微调「子代理拿货价」与「零售推广价」。"
            : "下方显示您的专属拿货底价；您可统一设置或微调通过您的推广链接下单的零售价格（留空 0 则跟随上级/平台零售价）。"}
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

      {/* Global Batch Rule Card */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Tags className="h-4 w-4 text-[#D97757]" />
          <h2 className="text-sm font-extrabold">批量统一加价规则（未单品覆盖的 SKU 自动遵循此规则）</h2>
        </div>

        <form onSubmit={saveBatchRules} className="grid gap-4 md:grid-cols-3 items-end">
          {isSuper && (
            <div className="space-y-1.5 rounded-xl border border-black/[0.07] bg-[#faf9f6] p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
              <label className="block text-xs font-bold">给下级子代理的拿货加价</label>
              <div className="flex gap-2">
                <select
                  value={subMode}
                  onChange={(e) => setSubMode(e.target.value as "percent" | "fixed")}
                  className="h-10 rounded-xl border border-black/[0.1] bg-white px-2.5 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
                >
                  <option value="percent">百分比 (+%)</option>
                  <option value="fixed">固定加价 (+¥)</option>
                </select>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={subVal}
                  onChange={(e) => setSubVal(e.target.value)}
                  placeholder="2"
                />
              </div>
              <p className="text-[11px] text-zinc-400">基于您的超代进货底价往上加价</p>
            </div>
          )}

          <div className="space-y-1.5 rounded-xl border border-black/[0.07] bg-[#faf9f6] p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
            <label className="block text-xs font-bold">直推买家零售加价（0 = 默认零售价）</label>
            <div className="flex gap-2">
              <select
                value={retailMode}
                onChange={(e) => setRetailMode(e.target.value as "percent" | "fixed")}
                className="h-10 rounded-xl border border-black/[0.1] bg-white px-2.5 text-xs font-semibold outline-none dark:border-white/12 dark:bg-[#141722]"
              >
                <option value="percent">百分比 (+%)</option>
                <option value="fixed">固定加价 (+¥)</option>
              </select>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={retailVal}
                onChange={(e) => setRetailVal(e.target.value)}
                placeholder="0"
              />
            </div>
            <p className="text-[11px] text-zinc-400">设为 0 时按平台默认零售价（或上级零售价）销售</p>
          </div>

          <div className="flex items-center justify-end">
            <Button type="submit" disabled={savingBatch} className="w-full md:w-auto">
              <Save className="h-4 w-4" />
              {savingBatch ? "正在保存..." : "保存统一规则"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <Input
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="搜索商品名称、分类或规格..."
          className="pl-10"
        />
      </div>

      {/* SKU Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-[#faf9f6] text-[11px] font-semibold text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <th className="px-5 py-3">商品 / 规格</th>
                <th className="px-4 py-3">主站零售价</th>
                <th className="px-4 py-3">我的拿货底价</th>
                {isSuper && <th className="px-4 py-3">子代理拿货价 (覆盖)</th>}
                <th className="px-4 py-3">推广零售价 (覆盖)</th>
                <th className="px-4 py-3">单笔预估毛利</th>
                <th className="px-5 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {filteredProducts.flatMap((p) =>
                p.skus.map((s) => {
                  const d = drafts[s.skuId] ?? { sub: "", retail: "" };
                  const effRetail = isSuper ? s.superRetailPrice : s.subRetailPrice;
                  const profit = Math.max(0, effRetail - s.myPurchasePrice);
                  const hasOverride =
                    s.savedRetailPrice !== null || (isSuper && s.savedSubAgentPrice !== null);

                  return (
                    <tr key={s.skuId} className="hover:bg-[#faf9f6] dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <p className="font-bold text-[#09090b] dark:text-white">{p.productName}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">{s.skuName}</span>
                          {hasOverride && <Badge variant="orange">单品调价</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-400">
                        ¥{s.platformRetailPrice.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono font-extrabold text-[#D97757]">
                        ¥{s.myPurchasePrice.toFixed(2)}
                      </td>
                      {isSuper && (
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.01"
                              min={s.myPurchasePrice}
                              placeholder={s.subAgentPrice.toFixed(2)}
                              value={d.sub}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [s.skuId]: { ...d, sub: e.target.value },
                                }))
                              }
                              className="h-8 w-24 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 font-mono text-xs outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-white/[0.04]"
                            />
                            <span className="font-mono text-[10px] text-zinc-400">
                              现 ¥{s.subAgentPrice.toFixed(2)}
                            </span>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min={s.myPurchasePrice}
                            placeholder={effRetail.toFixed(2)}
                            value={d.retail}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.skuId]: { ...d, retail: e.target.value },
                              }))
                            }
                            className="h-8 w-24 rounded-lg border border-black/[0.1] bg-[#faf9f6] px-2 font-mono text-xs outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-white/[0.04]"
                          />
                          <span className="font-mono text-[10px] text-zinc-400">
                            现 ¥{effRetail.toFixed(2)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +¥{profit.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={savingSkuId === s.skuId}
                            onClick={() => void saveSkuOverride(s)}
                          >
                            保存
                          </Button>
                          {hasOverride && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={savingSkuId === s.skuId}
                              onClick={() => void resetSku(s)}
                              title="恢复按统一加价规则计算"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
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
