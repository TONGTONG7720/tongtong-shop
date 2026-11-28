"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Coins,
  Link2,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

interface UpstreamStoreItem {
  id: string;
  name: string;
  adapterType: "rainbow" | "acgfaka" | "generic_json" | "sandbox";
  baseUrl: string;
  merchantId: string;
  apiKey: string;
  cachedBalance: string | null;
  lowBalanceThreshold: string;
  status: "ACTIVE" | "INACTIVE";
  priority: number;
  _count: { mappings: number; orderLogs: number };
}

interface SkuOption {
  id: string;
  name: string;
  price: string;
  localStock: number;
  product: { id: string; name: string; slug: string };
}

interface MappingItem {
  id: string;
  skuId: string;
  storeId: string;
  remoteProductId: string;
  remoteSkuId: string | null;
  maxUnitCost: string;
  fallbackCost: string | null;
  cachedPrice: string | null;
  cachedStock: number | null;
  preferLocalStock: boolean;
  status: "ACTIVE" | "INACTIVE";
  store: { id: string; name: string; adapterType: string; status: string; cachedBalance: string | null };
  sku: { id: string; name: string; price: string; product: { name: string; slug: string } };
}

interface UpstreamLogItem {
  id: string;
  orderId: string;
  remoteOrderNo: string | null;
  quantity: number;
  unitCost: string;
  totalCost: string;
  saleAmount: string;
  profit: string;
  status: "SUCCESS" | "FAILED" | "SKIPPED";
  errorMessage: string | null;
  createdAt: string;
  store: { name: string; adapterType: string };
  order: { orderNo: string; status: string };
}

interface ProbeCandidate {
  mapId: string;
  storeId: string;
  storeName: string;
  adapterType: string;
  remoteProductId: string;
  unitPrice: number | null;
  stock: number | null;
  balance: number | null;
  maxUnitCost: number;
  eligible: boolean;
  isWinner: boolean;
  skipReason: string | null;
}

interface SuppliersPayload {
  stores: UpstreamStoreItem[];
  mappings: MappingItem[];
  recentLogs: UpstreamLogItem[];
  cardSkus: SkuOption[];
  summary: {
    storeCount: number;
    activeStoreCount: number;
    totalBalance: string;
    mappingCount: number;
    successOrderCount: number;
    totalProfit: string;
    totalCost: string;
  };
}

const ADAPTER_OPTIONS = [
  { value: "rainbow", label: "彩虹发卡 / 云商城 API" },
  { value: "acgfaka", label: "异次元发卡 (ACG-Faka)" },
  { value: "generic_json", label: "通用 REST JSON 货源协议" },
  { value: "sandbox", label: "本地沙盒模拟货源（演练比价选店）" },
] as const;

const SELECT_CLS =
  "h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none transition-all focus:border-[#09090b] focus:bg-white dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100 dark:focus:border-white/40";

async function fetchSuppliersPayload(): Promise<SuppliersPayload> {
  const res = await fetch("/api/admin/suppliers", { cache: "no-store" });
  const data = (await res.json()) as SuppliersPayload & { error?: string };
  if (!res.ok) throw new Error(data.error || "加载上游货源数据失败");
  return data;
}

export default function AdminSuppliersPage() {
  const [data, setData] = React.useState<SuppliersPayload | null>(null);
  const [tab, setTab] = React.useState<"stores" | "mappings" | "logs">("stores");
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Add Store Form
  const [showAddStore, setShowAddStore] = React.useState(false);
  const [storeName, setStoreName] = React.useState("");
  const [adapterType, setAdapterType] = React.useState<"rainbow" | "acgfaka" | "generic_json" | "sandbox">("rainbow");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [merchantId, setMerchantId] = React.useState("");
  const [apiKey, setApiKey] = React.useState("");
  const [lowThreshold, setLowThreshold] = React.useState("50");
  const [priority, setPriority] = React.useState("0");
  const [sandboxConfigText, setSandboxConfigText] = React.useState(
    '{"mockBalance": 500, "mockQuotes": {"P101": {"price": 98, "stock": 15, "cardPrefix": "UP-DEMO"}}}'
  );

  // Add Mapping Form
  const [mapSkuId, setMapSkuId] = React.useState("");
  const [mapStoreId, setMapStoreId] = React.useState("");
  const [remoteProductId, setRemoteProductId] = React.useState("");
  const [maxUnitCost, setMaxUnitCost] = React.useState("110");
  const [fallbackCost, setFallbackCost] = React.useState("");
  const [preferLocalStock, setPreferLocalStock] = React.useState(true);

  // Live Probe Results
  const [probeSkuId, setProbeSkuId] = React.useState("");
  const [probeResults, setProbeResults] = React.useState<ProbeCandidate[] | null>(null);

  const applyPayload = React.useCallback((payload: SuppliersPayload) => {
    setData(payload);
    setMapSkuId((prev) => prev || payload.cardSkus[0]?.id || "");
    setProbeSkuId((prev) => prev || payload.cardSkus[0]?.id || "");
    setMapStoreId((prev) => prev || payload.stores[0]?.id || "");
  }, []);

  const reload = React.useCallback(async () => {
    try {
      const payload = await fetchSuppliersPayload();
      applyPayload(payload);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "加载失败");
    }
  }, [applyPayload]);

  React.useEffect(() => {
    let active = true;
    fetchSuppliersPayload()
      .then((payload) => {
        if (active) applyPayload(payload);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : "加载失败");
      });
    return () => {
      active = false;
    };
  }, [applyPayload]);

  async function handleCreateStore(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setBusyId("create-store");
    try {
      let extraConfig: Record<string, unknown> | undefined;
      if (adapterType === "sandbox" && sandboxConfigText.trim()) {
        try {
          extraConfig = JSON.parse(sandboxConfigText) as Record<string, unknown>;
        } catch {
          setErr("沙盒扩展配置不是合法 JSON");
          return;
        }
      }
      const res = await fetch("/api/admin/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: storeName,
          adapterType,
          baseUrl: adapterType === "sandbox" ? "https://sandbox.local" : baseUrl,
          merchantId,
          apiKey,
          lowBalanceThreshold: Number(lowThreshold) || 50,
          priority: Number(priority) || 0,
          extraConfig,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "添加上游店铺失败");
        return;
      }
      setStoreName("");
      setBaseUrl("");
      setMerchantId("");
      setApiKey("");
      setShowAddStore(false);
      setMsg("已添加上游店铺");
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSyncBalance(id: string) {
    setBusyId(`sync-${id}`);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/admin/suppliers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "syncBalance" }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMsg(json.message);
        await reload();
      } else {
        setErr(json.message || json.error || "同步失败");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleStore(store: UpstreamStoreItem) {
    setBusyId(`toggle-${store.id}`);
    try {
      await fetch(`/api/admin/suppliers/${store.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          status: store.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        }),
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteStore(id: string) {
    setBusyId(`del-${id}`);
    try {
      await fetch(`/api/admin/suppliers/${id}`, { method: "DELETE" });
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpsertMapping(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setBusyId("create-map");
    try {
      const res = await fetch("/api/admin/suppliers/mappings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          skuId: mapSkuId,
          storeId: mapStoreId,
          remoteProductId,
          maxUnitCost: Number(maxUnitCost),
          fallbackCost: fallbackCost ? Number(fallbackCost) : null,
          preferLocalStock,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || "保存映射失败");
        return;
      }
      setRemoteProductId("");
      setMsg("已保存 SKU 多店比价映射");
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleProbeSku() {
    if (!probeSkuId) return;
    setBusyId("probe");
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/admin/suppliers/mappings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "probe", skuId: probeSkuId, quantity: 1 }),
      });
      const json = await res.json();
      if (res.ok) {
        setProbeResults(json.candidates ?? []);
        await reload();
      } else {
        setErr(json.error || "实时比价失败");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteMapping(id: string) {
    setBusyId(`del-map-${id}`);
    try {
      await fetch(`/api/admin/suppliers/mappings?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleMapping(m: MappingItem) {
    setBusyId(`toggle-map-${m.id}`);
    try {
      await fetch("/api/admin/suppliers/mappings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: m.id,
          status: m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        }),
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  if (err && !data) return <p className="text-sm text-red-500">{err}</p>;
  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-64 animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
        <div className="h-80 animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.05]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-semibold text-zinc-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
            <Network className="h-3.5 w-3.5 text-emerald-500" />
            多店铺智能比价进货引擎（未绑定映射的商品保持原有手动/本地发卡）
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
            多店比价货源中心
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            配置多家上游店铺与商品映射后，买家下单付款时自动全网挑最低价进货、故障自动切下一家、超成本红线自动熔断，并自动记录每单净毛利。
          </p>
        </div>

        <Button type="button" onClick={() => setShowAddStore((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showAddStore ? "收起表单" : "接入上游店铺"}
        </Button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>已接入上游店铺</span>
            <Store className="h-4 w-4" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#09090b] dark:text-white">
            {data.summary.activeStoreCount}{" "}
            <span className="text-xs font-normal text-zinc-400">/ {data.summary.storeCount} 家</span>
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>上游预存款总余额</span>
            <Coins className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ¥{data.summary.totalBalance}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>已配置比价映射</span>
            <Link2 className="h-4 w-4" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#09090b] dark:text-white">
            {data.summary.mappingCount}{" "}
            <span className="text-xs font-normal text-zinc-400">条规则</span>
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>自动进货累计净毛利</span>
            <TrendingUp className="h-4 w-4 text-[#D97757]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#D97757]">
            ¥{data.summary.totalProfit}{" "}
            <span className="text-xs font-normal text-zinc-400">
              ({data.summary.successOrderCount} 单)
            </span>
          </p>
        </Card>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}
      {err && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {err}
        </div>
      )}

      {/* Add Upstream Store Drawer */}
      {showAddStore && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
            <h2 className="text-sm font-extrabold">新增上游货源店铺</h2>
            <span className="text-[11px] text-zinc-500">
              先用「沙盒模拟货源」即可免外部店铺直接在本地演练多店最低价自动提卡
            </span>
          </div>
          <form onSubmit={handleCreateStore} className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold">店铺名称</label>
              <Input
                required
                placeholder="如：小A发卡货源站"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">协议类型</label>
              <select
                value={adapterType}
                onChange={(e) => setAdapterType(e.target.value as typeof adapterType)}
                className={SELECT_CLS}
              >
                {ADAPTER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">同价优先级（越小越先）</label>
              <Input
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            </div>

            {adapterType !== "sandbox" && (
              <div className="space-y-1.5 md:col-span-3">
                <label className="text-xs font-bold">上游店铺网址</label>
                <Input
                  required
                  placeholder="如 https://upstream-shop.com（末尾不带斜杠）"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold">对方商户 ID / 账号</label>
              <Input
                required
                placeholder="如 10086 或 SANDBOX-A"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">API 通讯密钥</label>
              <Input
                required
                placeholder="在对方后台获取的 API Key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold">低余额预警阈值（元）</label>
              <Input
                type="number"
                step="0.01"
                value={lowThreshold}
                onChange={(e) => setLowThreshold(e.target.value)}
              />
            </div>

            {adapterType === "sandbox" && (
              <div className="space-y-1.5 md:col-span-3">
                <label className="text-xs font-bold">沙盒模拟报价与余额 JSON</label>
                <Textarea
                  rows={2}
                  className="font-mono text-xs"
                  value={sandboxConfigText}
                  onChange={(e) => setSandboxConfigText(e.target.value)}
                />
              </div>
            )}

            <div className="md:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowAddStore(false)}>
                取消
              </Button>
              <Button type="submit" disabled={busyId === "create-store"}>
                {busyId === "create-store" ? "保存中..." : "确认添加店铺"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Pill Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "stores", label: `上游店铺池 (${data.stores.length})` },
          { key: "mappings", label: `SKU 多店比价规则 (${data.mappings.length})` },
          { key: "logs", label: `进货与毛利流水 (${data.recentLogs.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === item.key
                ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                : "border border-black/[0.08] bg-white text-zinc-600 hover:text-[#09090b] dark:border-white/10 dark:bg-[#10121a] dark:text-zinc-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Upstream Stores */}
      {tab === "stores" && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.stores.length === 0 ? (
            <Card className="p-8 text-center md:col-span-2 space-y-2">
              <p className="text-sm font-bold text-[#09090b] dark:text-white">
                暂未接入外部上游店铺
              </p>
              <p className="text-xs text-zinc-500">
                当前保持你手动/本地发卡完全不受影响；将来拿到他人发卡网 API 后点击右上角「接入上游店铺」即可随时启用多店比价。
              </p>
            </Card>
          ) : (
            data.stores.map((store) => (
              <Card key={store.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-[#09090b] dark:text-white">
                        {store.name}
                      </h3>
                      <Badge variant={store.status === "ACTIVE" ? "green" : "default"}>
                        {store.status}
                      </Badge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-zinc-500">
                      {store.adapterType} · 商户 {store.merchantId} · {store.baseUrl}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-zinc-400">预存余额</p>
                    <p className="font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                      {store.cachedBalance ? `¥${store.cachedBalance}` : "未同步"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 text-xs dark:border-white/[0.08]">
                  <span className="text-zinc-500">
                    绑定 SKU {store._count.mappings} 个 · 进货记录 {store._count.orderLogs} 条
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === `sync-${store.id}`}
                      onClick={() => void handleSyncBalance(store.id)}
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${busyId === `sync-${store.id}` ? "animate-spin" : ""}`}
                      />
                      测通 / 刷新余额
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === `toggle-${store.id}`}
                      onClick={() => void handleToggleStore(store)}
                    >
                      {store.status === "ACTIVE" ? "停用" : "启用"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busyId === `del-${store.id}`}
                      onClick={() => void handleDeleteStore(store.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Tab 2: SKU Multi-Store Mappings & Live Probe */}
      {tab === "mappings" && (
        <div className="space-y-6">
          {/* Add Mapping Form */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
              <h2 className="text-sm font-extrabold">为卡密商品 SKU 绑定多店铺货源</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                支持「本地库存优先」或「纯无货源全网比价」
              </span>
            </div>

            {data.stores.length === 0 ? (
              <p className="text-xs text-zinc-500">请先在「上游店铺池」添加至少 1 家上游店铺。</p>
            ) : (
              <form onSubmit={handleUpsertMapping} className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold">本地卡密商品规格 SKU</label>
                  <select
                    value={mapSkuId}
                    onChange={(e) => setMapSkuId(e.target.value)}
                    className={SELECT_CLS}
                  >
                    {data.cardSkus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.product.name} · {s.name}（售价 ¥{s.price} / 本地卡 {s.localStock}）
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">上游货源店铺</label>
                  <select
                    value={mapStoreId}
                    onChange={(e) => setMapStoreId(e.target.value)}
                    className={SELECT_CLS}
                  >
                    {data.stores.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.adapterType})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">对方商品 ID (remoteProductId)</label>
                  <Input
                    required
                    placeholder="如 108 或 P101"
                    value={remoteProductId}
                    onChange={(e) => setRemoteProductId(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">最高进货成本红线（元，防倒挂熔断）</label>
                  <Input
                    required
                    type="number"
                    step="0.01"
                    value={maxUnitCost}
                    onChange={(e) => setMaxUnitCost(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold">静态兜底参考价（元，可选）</label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="对方查价接口不返回单价时使用"
                    value={fallbackCost}
                    onChange={(e) => setFallbackCost(e.target.value)}
                  />
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferLocalStock}
                      onChange={(e) => setPreferLocalStock(e.target.checked)}
                    />
                    本地库存充足时优先发自己卡密
                  </label>
                </div>

                <div className="md:col-span-3 flex justify-end">
                  <Button type="submit" disabled={busyId === "create-map"}>
                    {busyId === "create-map" ? "保存中..." : "添加 / 更新比价映射"}
                  </Button>
                </div>
              </form>
            )}
          </Card>

          {/* Live Multi-Store Price Probe Playground */}
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-emerald-500" />
                  一键实时比价预演
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  立即并发向所有已绑定店铺询价并校验余额与成本红线，查看当前哪家胜出拿货。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={probeSkuId}
                  onChange={(e) => setProbeSkuId(e.target.value)}
                  className={SELECT_CLS}
                >
                  {data.cardSkus.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.product.name} · {s.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  disabled={busyId === "probe" || data.mappings.length === 0}
                  onClick={() => void handleProbeSku()}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyId === "probe" ? "animate-spin" : ""}`} />
                  立即比价
                </Button>
              </div>
            </div>

            {probeResults && (
              <div className="space-y-2">
                {probeResults.length === 0 ? (
                  <p className="text-xs text-zinc-500">该 SKU 暂无生效中的上游映射。</p>
                ) : (
                  probeResults.map((r) => (
                    <div
                      key={r.mapId}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                        r.isWinner
                          ? "border-emerald-500/40 bg-emerald-500/[0.08]"
                          : "border-black/[0.08] bg-[#faf9f6] dark:border-white/10 dark:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#09090b] dark:text-white">
                          {r.storeName}
                        </span>
                        {r.isWinner && <Badge variant="green">最低价胜出 · 自动选中</Badge>}
                        {!r.eligible && <Badge variant="danger">{r.skipReason || "跳过"}</Badge>}
                      </div>
                      <div className="flex items-center gap-4 font-mono">
                        <span>报价：{r.unitPrice !== null ? `¥${r.unitPrice.toFixed(2)}` : "-"}</span>
                        <span>库存：{r.stock ?? "未知"}</span>
                        <span>余额：{r.balance !== null ? `¥${r.balance.toFixed(2)}` : "-"}</span>
                        <span className="text-zinc-500">红线：¥{r.maxUnitCost.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </Card>

          {/* Existing Mappings Table */}
          <Card className="p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-black/[0.06] text-zinc-500 dark:border-white/[0.08]">
                <tr>
                  <th className="py-2 pr-3">本地商品 SKU</th>
                  <th className="py-2 pr-3">上游店铺 / 商品 ID</th>
                  <th className="py-2 pr-3">成本红线 / 最新报价</th>
                  <th className="py-2 pr-3">策略 / 状态</th>
                  <th className="py-2 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {data.mappings.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-3 font-semibold text-[#09090b] dark:text-white">
                      {m.sku.product.name} · {m.sku.name}
                      <span className="ml-2 font-mono text-zinc-400">(售价 ¥{m.sku.price})</span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="font-semibold">{m.store.name}</span>
                      <span className="ml-2 font-mono text-zinc-400">#{m.remoteProductId}</span>
                    </td>
                    <td className="py-3 pr-3 font-mono">
                      红线 ¥{m.maxUnitCost} / 报价{" "}
                      {m.cachedPrice ? `¥${m.cachedPrice}` : m.fallbackCost ? `¥${m.fallbackCost}` : "-"}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline">
                          {m.preferLocalStock ? "本地优先" : "直连比价"}
                        </Badge>
                        <Badge variant={m.status === "ACTIVE" ? "green" : "default"}>
                          {m.status}
                        </Badge>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleToggleMapping(m)}
                        >
                          {m.status === "ACTIVE" ? "停用" : "启用"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => void handleDeleteMapping(m.id)}
                        >
                          删除
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {data.mappings.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-zinc-500">
                      暂未配置 SKU 比价映射规则
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 3: Order Fulfillment & Profit Logs */}
      {tab === "logs" && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-black/[0.06] text-zinc-500 dark:border-white/[0.08]">
              <tr>
                <th className="py-2 pr-3">本地订单号</th>
                <th className="py-2 pr-3">上游店铺 / 外部单号</th>
                <th className="py-2 pr-3">实收 / 进货成本</th>
                <th className="py-2 pr-3">净利润</th>
                <th className="py-2">结果</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {data.recentLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 pr-3 font-mono font-semibold text-[#09090b] dark:text-white">
                    {log.order.orderNo}
                  </td>
                  <td className="py-3 pr-3">
                    {log.store.name}
                    {log.remoteOrderNo && (
                      <span className="ml-2 font-mono text-zinc-400">#{log.remoteOrderNo}</span>
                    )}
                  </td>
                  <td className="py-3 pr-3 font-mono">
                    ¥{log.saleAmount} / 成本 ¥{log.totalCost}
                  </td>
                  <td className="py-3 pr-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    ¥{log.profit}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          log.status === "SUCCESS"
                            ? "green"
                            : log.status === "FAILED"
                              ? "danger"
                              : "default"
                        }
                      >
                        {log.status}
                      </Badge>
                      {log.errorMessage && (
                        <span className="text-zinc-500">{log.errorMessage}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data.recentLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-zinc-500">
                    暂无自动比价进货记录
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
