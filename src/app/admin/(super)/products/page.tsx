"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { normalizeProductSlug } from "@/lib/utils";
import {
  calcMarkedUpPrice,
  extractProductSourceMeta,
  formatSkuStockBadge,
  mergeProductSourceMeta,
  resolveSkuSource,
  sanitizeHttpUrl,
  upsertSkuSourceInConfig,
  type PricingSettings,
} from "@/lib/supplier-sources";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

interface CategoryOption {
  id: string;
  name: string;
}

interface SkuItem {
  id: string;
  name: string;
  nameEn: string;
  price: string;
  originalPrice: string | null;
  durationDays: number | null;
  newapiQuota: number | null;
  status: string;
  _count?: {
    cardKeys?: number;
    supplierMaps?: number;
  };
}

interface ProductItem {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  nameEn: string;
  brand: string;
  description: string;
  descriptionEn: string;
  tutorial: string | null;
  deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
  supplierKey: string | null;
  supplierConfig?: Record<string, unknown> | null;
  requireLogin: boolean;
  status: string;
  sort: number;
  category?: { id: string; name: string };
  skus: SkuItem[];
}

const BRAND_OPTIONS = [
  { value: "openai", label: "OpenAI / Codex" },
  { value: "claude", label: "Claude / Anthropic" },
  { value: "grok", label: "Grok / xAI" },
  { value: "gemini", label: "Gemini / Google" },
  { value: "muse", label: "Muse Studio" },
  { value: "proxy", label: "住宅 IP" },
  { value: "sms", label: "国外接码" },
  { value: "api", label: "API 官 Key / 中转" },
  { value: "cursor", label: "Cursor IDE" },
  { value: "other", label: "其他" },
];

const SELECT_CLS =
  "h-10 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none transition-all focus:border-[#09090b] focus:bg-white dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100 dark:focus:border-white/40";

export default function AdminProductsPage() {
  const [products, setProducts] = React.useState<ProductItem[]>([]);
  const [categories, setCategories] = React.useState<CategoryOption[]>([]);
  const [pricing, setPricing] = React.useState<PricingSettings | null>(null);
  const [runningPricing, setRunningPricing] = React.useState<
    "syncNow" | "recalcAll" | "checkStockNow" | null
  >(null);
  const [checkingProductId, setCheckingProductId] = React.useState<string | null>(null);
  const [livePoll, setLivePoll] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<"ACTIVE" | "ALL" | "INACTIVE">("ACTIVE");
  const [stockFilter, setStockFilter] = React.useState<
    "ALL" | "IN_STOCK" | "OUT_OF_STOCK" | "PREORDER_OR_UNKNOWN"
  >("ALL");
  const [filterCat, setFilterCat] = React.useState<string>("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);

  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");
  const [copiedUrlKey, setCopiedUrlKey] = React.useState<string | null>(null);

  // Create product state
  const [categoryId, setCategoryId] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [name, setName] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [brand, setBrand] = React.useState("openai");
  const [deliveryType, setDeliveryType] = React.useState<"CARD" | "MANUAL" | "SHARED" | "NEWAPI">("CARD");
  const [supplierKey, setSupplierKey] = React.useState("");
  const [createShopName, setCreateShopName] = React.useState("");
  const [createSourceUrl, setCreateSourceUrl] = React.useState("");
  const [createCompareUrl, setCreateCompareUrl] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [tutorial, setTutorial] = React.useState("");
  const [formFieldsJson, setFormFieldsJson] = React.useState("[]");

  // Quick add SKU per product
  const [skuForm, setSkuForm] = React.useState<
    Record<
      string,
      { name: string; costPrice: string; price: string; originalPrice: string; extra: string }
    >
  >({});

  // Inline edit SKU state
  const [editingSkuId, setEditingSkuId] = React.useState<string | null>(null);
  const [skuEditDraft, setSkuEditDraft] = React.useState<{
    name: string;
    price: string;
    originalPrice: string;
    extra: string;
    status: "ACTIVE" | "INACTIVE";
    sourceShopName: string;
    sourceUrl: string;
    sourceCostPrice: string;
    sourceSubVariant: string;
    sourceNote: string;
    sourceLocked: boolean;
  }>({
    name: "",
    price: "",
    originalPrice: "",
    extra: "",
    status: "ACTIVE",
    sourceShopName: "",
    sourceUrl: "",
    sourceCostPrice: "",
    sourceSubVariant: "",
    sourceNote: "",
    sourceLocked: false,
  });
  const [savingSku, setSavingSku] = React.useState(false);

  // Inline edit Product state
  const [editingProductId, setEditingProductId] = React.useState<string | null>(null);
  const [productDraft, setProductDraft] = React.useState<{
    categoryId: string;
    slug: string;
    name: string;
    nameEn: string;
    brand: string;
    deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
    description: string;
    tutorial: string;
    sort: number;
    defaultShopName: string;
    defaultSourceUrl: string;
    compareUrl: string;
  }>({
    categoryId: "",
    slug: "",
    name: "",
    nameEn: "",
    brand: "openai",
    deliveryType: "CARD",
    description: "",
    tutorial: "",
    sort: 0,
    defaultShopName: "",
    defaultSourceUrl: "",
    compareUrl: "",
  });
  const [savingProduct, setSavingProduct] = React.useState(false);

  function flashNotice(text: string) {
    setError("");
    setNotice(text);
    setTimeout(() => setNotice((prev) => (prev === text ? "" : prev)), 3200);
  }

  async function copyUrl(key: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrlKey(key);
      setTimeout(() => setCopiedUrlKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  async function reload() {
    const [pRes, prRes] = await Promise.all([
      fetch("/api/admin/products"),
      fetch("/api/admin/pricing"),
    ]);
    const pData = await pRes.json();
    if (pRes.ok) setProducts(pData.items);
    if (prRes.ok) {
      const prData = await prRes.json();
      if (prData.pricing) setPricing(prData.pricing);
    }
  }

  React.useEffect(() => {
    if (!livePoll) return;
    const timer = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !editingProductId &&
        !editingSkuId &&
        !showCreate &&
        !checkingProductId &&
        runningPricing === null
      ) {
        void reload();
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [livePoll, editingProductId, editingSkuId, showCreate, checkingProductId, runningPricing]);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/products"),
      fetch("/api/admin/categories"),
      fetch("/api/admin/pricing"),
    ]).then(async ([pRes, cRes, prRes]) => {
      if (!active) return;
      const pData = await pRes.json();
      const cData = await cRes.json();
      if (!pRes.ok) return setError(pData.error || "加载失败");
      setProducts(pData.items);
      if (cRes.ok) {
        setCategories(cData.items);
        setCategoryId((prev) => prev || cData.items[0]?.id || "");
      }
      if (prRes.ok) {
        const prData = await prRes.json();
        if (prData.pricing) setPricing(prData.pricing);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function runPricingAction(
    action: "syncNow" | "recalcAll" | "checkStockNow",
    productId?: string
  ) {
    if (productId) setCheckingProductId(productId);
    else setRunningPricing(action);
    setError("");
    try {
      const payload: Record<string, unknown> = { action };
      if (action === "recalcAll") {
        payload.markupPercent = Number(pricing?.markupPercent ?? 5);
      }
      if (productId) payload.productId = productId;
      const res = await fetch("/api/admin/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        return setError(d.error || "执行自动定价/库存巡检失败");
      }
      if (d.pricing) setPricing(d.pricing);
      flashNotice(
        d.result?.summary || d.pricing?.lastSyncSummary || "后台任务已执行完成"
      );
      await reload();
    } finally {
      if (productId) setCheckingProductId(null);
      else setRunningPricing(null);
    }
  }

  async function createProduct(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    let formFields = undefined;
    try {
      const parsed = JSON.parse(formFieldsJson || "[]");
      if (Array.isArray(parsed) && parsed.length > 0) formFields = parsed;
    } catch {
      return setError("formFields JSON 格式错误");
    }

    if (createSourceUrl.trim() && !sanitizeHttpUrl(createSourceUrl)) {
      return setError("主货源商品链接必须以 http:// 或 https:// 开头");
    }
    if (createCompareUrl.trim() && !sanitizeHttpUrl(createCompareUrl)) {
      return setError("比价备选页链接必须以 http:// 或 https:// 开头");
    }

    const createConfig = mergeProductSourceMeta({}, {
      defaultShopName: createShopName.trim() || undefined,
      defaultSourceUrl: createSourceUrl.trim() || undefined,
      compareUrl: createCompareUrl.trim() || undefined,
    });

    const finalSlug = normalizeProductSlug(slug.trim() || nameEn || name);
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        slug: finalSlug,
        name,
        nameEn: nameEn || name,
        brand,
        deliveryType,
        supplierKey: supplierKey || null,
        supplierConfig: Object.keys(createConfig).length > 0 ? createConfig : null,
        description: description || name,
        descriptionEn: description || nameEn || name,
        tutorial: tutorial || null,
        formFields,
      }),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || "创建失败");
    setSlug("");
    setName("");
    setNameEn("");
    setCreateShopName("");
    setCreateSourceUrl("");
    setCreateCompareUrl("");
    setDescription("");
    setTutorial("");
    setShowCreate(false);
    flashNotice("新商品创建成功（请继续在下方添加至少 1 个在售规格 SKU，前台首页才会展示）");
    void reload();
  }

  function startEditProduct(p: ProductItem) {
    const meta = extractProductSourceMeta(p.supplierConfig);
    setEditingProductId(p.id);
    setProductDraft({
      categoryId: p.categoryId,
      slug: p.slug,
      name: p.name,
      nameEn: p.nameEn,
      brand: p.brand,
      deliveryType: p.deliveryType,
      description: p.description,
      tutorial: p.tutorial ?? "",
      sort: p.sort,
      defaultShopName: meta.defaultShopName ?? "",
      defaultSourceUrl: meta.defaultSourceUrl ?? "",
      compareUrl: meta.compareUrl ?? "",
    });
  }

  async function saveEditProduct(id: string) {
    if (productDraft.defaultSourceUrl.trim() && !sanitizeHttpUrl(productDraft.defaultSourceUrl)) {
      return setError("主货源商品链接必须以 http:// 或 https:// 开头");
    }
    if (productDraft.compareUrl.trim() && !sanitizeHttpUrl(productDraft.compareUrl)) {
      return setError("比价备选页链接必须以 http:// 或 https:// 开头");
    }
    setSavingProduct(true);
    setError("");
    try {
      const existingProduct = products.find((item) => item.id === id);
      const nextSupplierConfig = mergeProductSourceMeta(existingProduct?.supplierConfig, {
        defaultShopName: productDraft.defaultShopName.trim() || undefined,
        defaultSourceUrl: productDraft.defaultSourceUrl.trim() || undefined,
        compareUrl: productDraft.compareUrl.trim() || undefined,
      });
      const normalizedSlug = normalizeProductSlug(
        productDraft.slug.trim() || productDraft.nameEn.trim() || productDraft.name.trim()
      );
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: productDraft.categoryId,
          slug: normalizedSlug,
          name: productDraft.name.trim(),
          nameEn: productDraft.nameEn.trim() || productDraft.name.trim(),
          brand: productDraft.brand,
          deliveryType: productDraft.deliveryType,
          description: productDraft.description,
          tutorial: productDraft.tutorial || null,
          sort: Number(productDraft.sort) || 0,
          supplierConfig: Object.keys(nextSupplierConfig).length > 0 ? nextSupplierConfig : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || "保存商品失败");
      setEditingProductId(null);
      flashNotice("商品信息与货源配置已保存，前台实时更新");
      void reload();
    } finally {
      setSavingProduct(false);
    }
  }

  async function addSku(product: ProductItem) {
    const f = skuForm[product.id];
    if (!f?.name?.trim() || !f?.price?.trim()) {
      return setError("请先填写新 SKU 的名称和价格");
    }
    setError("");
    const res = await fetch("/api/admin/skus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: product.id,
        name: f.name.trim(),
        nameEn: f.name.trim(),
        price: f.price,
        originalPrice: f.originalPrice?.trim() || null,
        durationDays: product.deliveryType === "SHARED" ? Number(f.extra) || 30 : null,
        newapiQuota: product.deliveryType === "NEWAPI" ? Number(f.extra) || 500000 : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || "添加 SKU 失败");

    const trimmedCost = f.costPrice?.trim();
    const meta = extractProductSourceMeta(product.supplierConfig);
    if (trimmedCost && meta.defaultSourceUrl && d.item?.id) {
      const nextCfg = upsertSkuSourceInConfig(product.supplierConfig, d.item.id, {
        url: meta.defaultSourceUrl,
        shopName: meta.defaultShopName,
        costPrice: Number(trimmedCost).toFixed(2),
      });
      await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supplierConfig: nextCfg }),
      });
    }

    setSkuForm((prev) => ({
      ...prev,
      [product.id]: { name: "", costPrice: "", price: "", originalPrice: "", extra: "" },
    }));
    flashNotice(`已添加规格「${f.name.trim()}」`);
    void reload();
  }

  function startEditSku(product: ProductItem, sku: SkuItem) {
    const meta = extractProductSourceMeta(product.supplierConfig);
    const exactSource = meta.skuSources?.[sku.id];
    setEditingSkuId(sku.id);
    setSkuEditDraft({
      name: sku.name,
      price: String(Number(sku.price)),
      originalPrice: sku.originalPrice ? String(Number(sku.originalPrice)) : "",
      extra:
        product.deliveryType === "SHARED"
          ? String(sku.durationDays ?? 30)
          : product.deliveryType === "NEWAPI"
            ? String(sku.newapiQuota ?? 5000000)
            : "",
      status: sku.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      sourceShopName: exactSource?.shopName ?? "",
      sourceUrl: exactSource?.url ?? "",
      sourceCostPrice: exactSource?.costPrice ?? "",
      sourceSubVariant: exactSource?.subVariant ?? "",
      sourceNote: exactSource?.note ?? "",
      sourceLocked: exactSource?.locked === true,
    });
  }

  async function saveEditSku(product: ProductItem, skuId: string) {
    const priceNum = Number(skuEditDraft.price);
    if (!skuEditDraft.name.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      return setError("请输入有效的 SKU 名称和价格");
    }
    const meta = extractProductSourceMeta(product.supplierConfig);
    const effectiveSourceUrl =
      skuEditDraft.sourceUrl.trim() ||
      (skuEditDraft.sourceLocked ? meta.defaultSourceUrl ?? "" : "");
    if (skuEditDraft.sourceUrl.trim() && !sanitizeHttpUrl(skuEditDraft.sourceUrl)) {
      return setError("对应店铺商品链接必须以 http:// 或 https:// 开头");
    }
    if (skuEditDraft.sourceLocked && !effectiveSourceUrl) {
      return setError("锁定自动跟价需先填写该 SKU 或商品的货源链接");
    }
    setSavingSku(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        name: skuEditDraft.name.trim(),
        price: priceNum.toFixed(2),
        originalPrice: skuEditDraft.originalPrice.trim()
          ? Number(skuEditDraft.originalPrice).toFixed(2)
          : null,
        status: skuEditDraft.status,
      };
      if (product.deliveryType === "SHARED" && skuEditDraft.extra) {
        payload.durationDays = Number(skuEditDraft.extra);
      }
      if (product.deliveryType === "NEWAPI" && skuEditDraft.extra) {
        payload.newapiQuota = Number(skuEditDraft.extra);
      }
      const res = await fetch(`/api/admin/skus/${skuId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || "修改价格失败");

      const nextSupplierConfig = upsertSkuSourceInConfig(
        product.supplierConfig,
        skuId,
        effectiveSourceUrl
          ? {
              url: effectiveSourceUrl,
              shopName: skuEditDraft.sourceShopName.trim() || undefined,
              costPrice: skuEditDraft.sourceCostPrice.trim() || undefined,
              subVariant: skuEditDraft.sourceSubVariant.trim() || undefined,
              note: skuEditDraft.sourceNote.trim() || undefined,
              locked: skuEditDraft.sourceLocked,
            }
          : null
      );
      const prevSerialized = JSON.stringify(product.supplierConfig ?? {});
      const nextSerialized = JSON.stringify(nextSupplierConfig);
      if (prevSerialized !== nextSerialized) {
        const cfgRes = await fetch(`/api/admin/products/${product.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierConfig: Object.keys(nextSupplierConfig).length > 0 ? nextSupplierConfig : null,
          }),
        });
        const cfgJson = await cfgRes.json();
        if (!cfgRes.ok) {
          return setError(cfgJson.error || "价格已保存，但更新 SKU 货源链接失败");
        }
      }

      setEditingSkuId(null);
      flashNotice(`规格已更新（现价 ¥${priceNum.toFixed(2)}），前台与后台货源已同步`);
      void reload();
    } finally {
      setSavingSku(false);
    }
  }

  async function deleteSku(sku: SkuItem) {
    if (!window.confirm(`确定删除规格「${sku.name}」吗？（若已关联历史订单建议改为下架）`)) {
      return;
    }
    setError("");
    const res = await fetch(`/api/admin/skus/${sku.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      return setError(d.error || "该 SKU 已关联历史订单无法直接删除，请点击编辑将其设为下架");
    }
    flashNotice(`已删除规格「${sku.name}」`);
    void reload();
  }

  async function toggleStatus(p: ProductItem) {
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }),
    });
    if (res.ok) {
      flashNotice(p.status === "ACTIVE" ? `已下架「${p.name}」` : `已上架「${p.name}」`);
      void reload();
    }
  }

  const statusScopedProducts = products.filter((p) =>
    statusFilter === "ALL" ? true : p.status === statusFilter
  );

  const stockStats = React.useMemo(() => {
    let total = 0;
    let inStock = 0;
    let outOfStock = 0;
    let preorder = 0;
    let unknown = 0;
    for (const p of products) {
      if (p.status !== "ACTIVE") continue;
      for (const s of p.skus) {
        if (s.status !== "ACTIVE") continue;
        total++;
        const st = resolveSkuSource(p.supplierConfig, s.id).stockStatus ?? "unknown";
        if (st === "in_stock") inStock++;
        else if (st === "out_of_stock") outOfStock++;
        else if (st === "preorder") preorder++;
        else unknown++;
      }
    }
    return { total, inStock, outOfStock, preorder, unknown };
  }, [products]);

  const filteredProducts = statusScopedProducts.filter((p) => {
    if (filterCat !== "all" && p.categoryId !== filterCat) return false;
    if (stockFilter !== "ALL") {
      const activeSkus = p.skus.filter((s) => s.status === "ACTIVE");
      const targetSkus = activeSkus.length > 0 ? activeSkus : p.skus;
      const matchesStock = targetSkus.some((s) => {
        const st = resolveSkuSource(p.supplierConfig, s.id).stockStatus ?? "unknown";
        if (stockFilter === "IN_STOCK") return st === "in_stock";
        if (stockFilter === "OUT_OF_STOCK") return st === "out_of_stock";
        return st === "preorder" || st === "unknown";
      });
      if (!matchesStock) return false;
    }
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    const sourceMeta = extractProductSourceMeta(p.supplierConfig);
    const sourceMatch =
      (sourceMeta.defaultShopName?.toLowerCase().includes(q) ?? false) ||
      (sourceMeta.defaultSourceUrl?.toLowerCase().includes(q) ?? false) ||
      (sourceMeta.compareUrl?.toLowerCase().includes(q) ?? false) ||
      Object.values(sourceMeta.skuSources ?? {}).some(
        (entry) =>
          entry.url.toLowerCase().includes(q) ||
          (entry.shopName?.toLowerCase().includes(q) ?? false) ||
          (entry.note?.toLowerCase().includes(q) ?? false)
      );
    return (
      p.name.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.skus.some((s) => s.name.toLowerCase().includes(q)) ||
      sourceMatch
    );
  });

  const activeTotalCount = products.filter((p) => p.status === "ACTIVE").length;
  const inactiveTotalCount = products.length - activeTotalCount;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">商品与 SKU 管理</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            直接点击任意规格 SKU 的「改价 / 编辑」按钮即可实时修改售价、货源与自动跟价锁定状态。
          </p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? <ChevronUp className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "收起新增表单" : "新增商品"}
        </Button>
      </div>

      {/* Auto-Pricing & Real-Time Stock Monitor Engine Bar */}
      {pricing && (
        <Card className="space-y-3 border-emerald-500/25 bg-emerald-500/[0.04] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  自动定价与跟价引擎
                </span>
                <Badge variant="green">默认加价 +{pricing.markupPercent}%</Badge>
                <Badge variant="outline">
                  {pricing.autoSyncEnabled
                    ? `每 ${pricing.syncIntervalHours}h 自动跟价（防错价 ±${pricing.maxChangePercent}%）`
                    : "定时跟价已关闭"}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                {pricing.lastSyncAt
                  ? `最近跟价 ${new Date(pricing.lastSyncAt).toLocaleString("zh-CN", {
                      timeZone: "Asia/Shanghai",
                      hour12: false,
                    })} · `
                  : ""}
                {pricing.lastSyncSummary || "尚未执行自动同步"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={runningPricing !== null}
                onClick={() => void runPricingAction("syncNow")}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${runningPricing === "syncNow" ? "animate-spin" : ""}`}
                />
                {runningPricing === "syncNow" ? "同步中..." : "立即同步低价"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={runningPricing !== null}
                onClick={() => void runPricingAction("recalcAll")}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                {runningPricing === "recalcAll"
                  ? "重算中..."
                  : `按 +${pricing.markupPercent}% 重算全站`}
              </Button>
              <Link
                href="/admin/settings?tab=pricing"
                className="inline-flex h-8 items-center rounded-xl border border-black/[0.08] bg-white px-2.5 text-xs font-semibold text-zinc-600 hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-white"
              >
                配置规则
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-500/15 pt-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-[#09090b] dark:text-zinc-100">
                  <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  实时货源库存监控
                </span>
                <Badge variant="outline">
                  {pricing.stockMonitorEnabled
                    ? `每 ${pricing.stockCheckIntervalMinutes ?? 5} 分钟自动巡检`
                    : "定时巡检已关闭"}
                </Badge>
                {pricing.autoSyncSkuStock && (
                  <Badge variant="green">缺货自动同步前台禁拍</Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((cur) => (cur === "IN_STOCK" ? "ALL" : "IN_STOCK"))
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-500/20 cursor-pointer dark:text-emerald-300"
                >
                  有货 {stockStats.inStock}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((cur) => (cur === "OUT_OF_STOCK" ? "ALL" : "OUT_OF_STOCK"))
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer ${
                    stockStats.outOfStock > 0
                      ? "border-red-500/40 bg-red-500/12 text-red-700 hover:bg-red-500/20 dark:text-red-300"
                      : "border-black/10 bg-white/70 text-zinc-500 dark:border-white/10 dark:bg-white/[0.04]"
                  }`}
                >
                  <AlertTriangle className="h-3 w-3" />
                  缺货预警 {stockStats.outOfStock}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((cur) =>
                      cur === "PREORDER_OR_UNKNOWN" ? "ALL" : "PREORDER_OR_UNKNOWN"
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-800 hover:bg-amber-500/20 cursor-pointer dark:text-amber-300"
                >
                  预订 {stockStats.preorder} · 待巡检 {stockStats.unknown}
                </button>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {pricing.lastStockCheckAt
                    ? `最近巡检 ${new Date(pricing.lastStockCheckAt).toLocaleString("zh-CN", {
                        timeZone: "Asia/Shanghai",
                        hour12: false,
                      })}`
                    : "尚未巡检"}
                  {pricing.lastStockSummary ? ` · ${pricing.lastStockSummary}` : ""}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLivePoll((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  livePoll
                    ? "border-emerald-500/35 bg-white text-emerald-700 dark:bg-white/[0.06] dark:text-emerald-300"
                    : "border-black/[0.08] bg-white/60 text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    livePoll ? "animate-pulse bg-emerald-500" : "bg-zinc-400"
                  }`}
                />
                {livePoll ? "30s 实时刷新" : "已暂停自动刷新"}
              </button>
              <Button
                size="sm"
                disabled={runningPricing !== null}
                onClick={() => void runPricingAction("checkStockNow")}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    runningPricing === "checkStockNow" ? "animate-spin" : ""
                  }`}
                />
                {runningPricing === "checkStockNow" ? "巡检中..." : "立即巡检全站库存"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Feedback Banner */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Create Product Form */}
      {showCreate && (
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-bold">新增商品</h2>
          <form onSubmit={createProduct} className="grid gap-3 sm:grid-cols-3">
            <select
              className={SELECT_CLS}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Input
              placeholder="访问路径 Slug（选填，如 chatgpt-pro-50x，留空自动生成）"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              onBlur={() => {
                if (slug.trim()) setSlug(normalizeProductSlug(slug));
              }}
            />
            <Input
              required
              placeholder="商品名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder="英文名称（选填）"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
            <select
              className={SELECT_CLS}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              {BRAND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              className={SELECT_CLS}
              value={deliveryType}
              onChange={(e) => setDeliveryType(e.target.value as never)}
            >
              <option value="CARD">CARD (卡密自动发)</option>
              <option value="MANUAL">MANUAL (代充开通)</option>
              <option value="SHARED">SHARED (共享座位)</option>
              <option value="NEWAPI">NEWAPI (API 实时码)</option>
            </select>
            {deliveryType === "MANUAL" && (
              <select
                className={SELECT_CLS}
                value={supplierKey}
                onChange={(e) => setSupplierKey(e.target.value)}
              >
                <option value="">手动处理 (无上游)</option>
                <option value="manual">manual (人工)</option>
                <option value="demo">demo (演示适配器)</option>
              </select>
            )}
            <Input
              className="sm:col-span-2"
              placeholder="商品简介"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              placeholder="主货源店铺名（仅后台可见，选填）"
              value={createShopName}
              onChange={(e) => setCreateShopName(e.target.value)}
            />
            <Input
              className="sm:col-span-2"
              placeholder="主货源商品链接（https://...，仅后台可见）"
              value={createSourceUrl}
              onChange={(e) => setCreateSourceUrl(e.target.value)}
            />
            <Input
              className="sm:col-span-3"
              placeholder="比价备选页链接（如 https://aiprice.club/market/category/...，选填）"
              value={createCompareUrl}
              onChange={(e) => setCreateCompareUrl(e.target.value)}
            />
            <Textarea
              className="sm:col-span-3"
              placeholder="使用说明 / 教程（每行一步，将在商品详情页自动渲染为交互清单）"
              value={tutorial}
              onChange={(e) => setTutorial(e.target.value)}
            />
            {deliveryType === "MANUAL" && (
              <Textarea
                className="sm:col-span-3 font-mono text-xs"
                placeholder='自定义表单 JSON，如 [{"key":"accountEmail","label":"账号邮箱","type":"email","required":true}]'
                value={formFieldsJson}
                onChange={(e) => setFormFieldsJson(e.target.value)}
              />
            )}
            <div>
              <Button type="submit">创建商品</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filter & Search Bar */}
      <div className="space-y-2.5 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setFilterCat("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filterCat === "all"
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : "text-zinc-500 hover:bg-black/[0.05] hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              全部分类 ({statusScopedProducts.length})
            </button>
            {categories.map((c) => {
              const count = statusScopedProducts.filter((p) => p.categoryId === c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilterCat(c.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    filterCat === c.id
                      ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                      : "text-zinc-500 hover:bg-black/[0.05] hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {c.name} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="搜索商品 / SKU / 货源店铺..."
              className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-2 dark:border-white/[0.07]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              上架状态:
            </span>
            {(
              [
                { key: "ACTIVE", label: `在售 (${activeTotalCount})` },
                { key: "ALL", label: `全部 (${products.length})` },
                { key: "INACTIVE", label: `已下架 (${inactiveTotalCount})` },
              ] as const
            ).map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  statusFilter === st.key
                    ? "bg-emerald-600 text-white dark:bg-emerald-500"
                    : "bg-black/[0.04] text-zinc-600 hover:bg-black/[0.08] dark:bg-white/[0.05] dark:text-zinc-300"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              货源库存:
            </span>
            {(
              [
                { key: "ALL", label: "全部" },
                { key: "IN_STOCK", label: `有货 (${stockStats.inStock})` },
                { key: "OUT_OF_STOCK", label: `缺货 (${stockStats.outOfStock})` },
                {
                  key: "PREORDER_OR_UNKNOWN",
                  label: `预订/待巡检 (${stockStats.preorder + stockStats.unknown})`,
                },
              ] as const
            ).map((sf) => (
              <button
                key={sf.key}
                type="button"
                onClick={() => setStockFilter(sf.key)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  stockFilter === sf.key
                    ? sf.key === "OUT_OF_STOCK"
                      ? "bg-red-600 text-white"
                      : "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                    : "bg-black/[0.04] text-zinc-600 hover:bg-black/[0.08] dark:bg-white/[0.05] dark:text-zinc-300"
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Cards with Inline Editable SKUs */}
      <div className="space-y-4">
        {filteredProducts.map((p) => {
          const isEditingThisProduct = editingProductId === p.id;
          const sourceMeta = extractProductSourceMeta(p.supplierConfig);
          return (
            <Card key={p.id} className="p-5 space-y-4">
              {/* Product Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">{p.name}</h3>
                    {p.category?.name && <Badge variant="default">{p.category.name}</Badge>}
                    <Badge variant="outline">{p.deliveryType}</Badge>
                    <Badge variant={p.status === "ACTIVE" ? "green" : "danger"}>
                      {p.status === "ACTIVE" ? "在售" : "已下架"}
                    </Badge>
                  </div>
                  <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    /products/{p.slug} {p.supplierKey ? `· 供应商: ${p.supplierKey}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sourceMeta.defaultSourceUrl && (
                    <a
                      href={sourceMeta.defaultSourceUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      title={
                        sourceMeta.defaultShopName
                          ? `${sourceMeta.defaultShopName} (${sourceMeta.defaultSourceUrl})`
                          : sourceMeta.defaultSourceUrl
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/[0.15] dark:text-emerald-300"
                    >
                      <Store className="h-3.5 w-3.5" />
                      去进货店铺
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {sourceMeta.compareUrl && (
                    <a
                      href={sourceMeta.compareUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      title={sourceMeta.compareUrl}
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] bg-[#faf9f6] px-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:text-white"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      比价备选
                    </a>
                  )}
                  {p.status === "ACTIVE" && (
                    <a
                      href={`/products/${encodeURIComponent(p.slug)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-xl border border-black/[0.08] px-2.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-black/25 hover:text-[#09090b] dark:border-white/10 dark:text-zinc-300 dark:hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      前台预览
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={checkingProductId !== null || runningPricing !== null}
                    onClick={() => void runPricingAction("checkStockNow", p.id)}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${checkingProductId === p.id ? "animate-spin" : ""}`}
                    />
                    {checkingProductId === p.id ? "巡检中..." : "查库存"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      isEditingThisProduct ? setEditingProductId(null) : startEditProduct(p)
                    }
                  >
                    {isEditingThisProduct ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        收起编辑
                      </>
                    ) : (
                      <>
                        <Edit3 className="h-3.5 w-3.5" />
                        编辑商品
                      </>
                    )}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(p)}>
                    {p.status === "ACTIVE" ? "下架" : "上架"}
                  </Button>
                </div>
              </div>

              {p.skus.filter((s) => s.status === "ACTIVE").length === 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  尚未添加在售规格（SKU），前台首页暂不展示——请在下方填写「新 SKU 名称」与「现价」并点击「添加 SKU」即可显示在前台。
                </div>
              )}

              {/* Inline Product Edit Panel */}
              {isEditingThisProduct && (
                <div className="rounded-2xl border border-black/[0.08] bg-[#faf9f6] p-4 space-y-3 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-xs font-bold">编辑商品基本信息与使用教程</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <select
                      className={SELECT_CLS}
                      value={productDraft.categoryId}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, categoryId: e.target.value }))
                      }
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder="商品名称"
                      value={productDraft.name}
                      onChange={(e) => setProductDraft((d) => ({ ...d, name: e.target.value }))}
                    />
                    <Input
                      placeholder="访问路径 Slug（如 chatgpt-pro-50x）"
                      value={productDraft.slug}
                      onChange={(e) => setProductDraft((d) => ({ ...d, slug: e.target.value }))}
                      onBlur={() => {
                        if (productDraft.slug.trim()) {
                          setProductDraft((d) => ({ ...d, slug: normalizeProductSlug(d.slug) }));
                        }
                      }}
                    />
                    <select
                      className={SELECT_CLS}
                      value={productDraft.brand}
                      onChange={(e) => setProductDraft((d) => ({ ...d, brand: e.target.value }))}
                    >
                      {BRAND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className={SELECT_CLS}
                      value={productDraft.deliveryType}
                      onChange={(e) =>
                        setProductDraft((d) => ({
                          ...d,
                          deliveryType: e.target.value as "CARD" | "MANUAL" | "SHARED" | "NEWAPI",
                        }))
                      }
                    >
                      <option value="CARD">CARD (卡密自动发)</option>
                      <option value="MANUAL">MANUAL (代充/人工处理)</option>
                      <option value="SHARED">SHARED (共享座位)</option>
                      <option value="NEWAPI">NEWAPI (API 实时码)</option>
                    </select>
                    <Input
                      type="number"
                      placeholder="排序（越小越靠前）"
                      value={productDraft.sort}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, sort: Number(e.target.value) }))
                      }
                    />
                    <Input
                      className="sm:col-span-3"
                      placeholder="商品简介"
                      value={productDraft.description}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, description: e.target.value }))
                      }
                    />
                    <Textarea
                      className="sm:col-span-3"
                      placeholder="分步使用说明（每行一步）"
                      value={productDraft.tutorial}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, tutorial: e.target.value }))
                      }
                    />
                    <Input
                      placeholder="主货源店铺名（仅后台可见）"
                      value={productDraft.defaultShopName}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, defaultShopName: e.target.value }))
                      }
                    />
                    <Input
                      className="sm:col-span-2"
                      placeholder="主货源商品链接（https://...）"
                      value={productDraft.defaultSourceUrl}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, defaultSourceUrl: e.target.value }))
                      }
                    />
                    <Input
                      className="sm:col-span-3"
                      placeholder="比价备选页链接（https://aiprice.club/...）"
                      value={productDraft.compareUrl}
                      onChange={(e) =>
                        setProductDraft((d) => ({ ...d, compareUrl: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      disabled={savingProduct}
                      onClick={() => saveEditProduct(p.id)}
                    >
                      {savingProduct ? "保存中..." : "保存商品修改"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingProductId(null)}
                    >
                      取消
                    </Button>
                  </div>
                </div>
              )}

              {/* SKU List with One-Click Price & Spec Editing */}
              <div className="space-y-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                    规格 SKU 与价格管理（共 {p.skus.length} 个）
                  </p>
                  <span className="text-[11px] text-zinc-400">点击右侧「改价」即时调整售价</span>
                </div>

                <div className="space-y-2">
                  {p.skus.map((s) => {
                    const isEditing = editingSkuId === s.id;
                    const resolved = resolveSkuSource(p.supplierConfig, s.id);
                    if (isEditing) {
                      return (
                        <div
                          key={s.id}
                          className="rounded-xl border border-[#09090b] bg-[#faf9f6] p-3.5 space-y-3 dark:border-white/35 dark:bg-white/[0.05]"
                        >
                          <div className="grid gap-2.5 sm:grid-cols-12 items-end">
                            <div className="sm:col-span-3 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                规格名称
                              </label>
                              <Input
                                value={skuEditDraft.name}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, name: e.target.value }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                售卖现价 (¥)
                              </label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                className="font-mono font-bold"
                                value={skuEditDraft.price}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, price: e.target.value }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                划线原价 (¥, 选填)
                              </label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="留空不显示"
                                className="font-mono"
                                value={skuEditDraft.originalPrice}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, originalPrice: e.target.value }))
                                }
                              />
                            </div>
                            {(p.deliveryType === "SHARED" || p.deliveryType === "NEWAPI") && (
                              <div className="sm:col-span-2 space-y-1">
                                <label className="text-[11px] font-semibold text-zinc-500">
                                  {p.deliveryType === "SHARED" ? "有效天数" : "Quota 额度"}
                                </label>
                                <Input
                                  type="number"
                                  className="font-mono"
                                  value={skuEditDraft.extra}
                                  onChange={(e) =>
                                    setSkuEditDraft((d) => ({ ...d, extra: e.target.value }))
                                  }
                                />
                              </div>
                            )}
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">状态</label>
                              <select
                                className={`${SELECT_CLS} w-full`}
                                value={skuEditDraft.status}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({
                                    ...d,
                                    status: e.target.value as "ACTIVE" | "INACTIVE",
                                  }))
                                }
                              >
                                <option value="ACTIVE">在售</option>
                                <option value="INACTIVE">停售</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid gap-2.5 border-t border-black/[0.06] pt-2.5 sm:grid-cols-12 items-end dark:border-white/[0.08]">
                            <div className="sm:col-span-3 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                对应进货店铺名
                              </label>
                              <Input
                                placeholder="如 嘀嗒AI-代理专用店铺"
                                value={skuEditDraft.sourceShopName}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, sourceShopName: e.target.value }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-5 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                对应店铺商品链接（https://...）
                              </label>
                              <Input
                                placeholder="留空则清除该 SKU 绑定 / 回退默认货源"
                                value={skuEditDraft.sourceUrl}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, sourceUrl: e.target.value }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                进货参考价 (¥)
                              </label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="15.00"
                                className="font-mono"
                                value={skuEditDraft.sourceCostPrice}
                                onChange={(e) => {
                                  const nextCost = e.target.value;
                                  const autoEnabled = pricing?.autoMarkupEnabled ?? true;
                                  const markupPct = pricing?.markupPercent ?? 5;
                                  const computed = autoEnabled
                                    ? calcMarkedUpPrice(nextCost, markupPct)
                                    : "";
                                  setSkuEditDraft((d) => ({
                                    ...d,
                                    sourceCostPrice: nextCost,
                                    ...(computed ? { price: computed } : {}),
                                  }));
                                }}
                              />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                货源子规格（防误跟价）
                              </label>
                              <Input
                                placeholder="如 5x成品(只能网页版)"
                                value={skuEditDraft.sourceSubVariant}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({
                                    ...d,
                                    sourceSubVariant: e.target.value,
                                  }))
                                }
                              />
                            </div>
                            <div className="sm:col-span-12 space-y-1">
                              <label className="text-[11px] font-semibold text-zinc-500">
                                货源备注（选填）
                              </label>
                              <Input
                                placeholder="充值说明/质保"
                                value={skuEditDraft.sourceNote}
                                onChange={(e) =>
                                  setSkuEditDraft((d) => ({ ...d, sourceNote: e.target.value }))
                                }
                              />
                            </div>
                          </div>

                          <label className="flex items-center gap-2 text-[11px] font-semibold text-zinc-600 cursor-pointer dark:text-zinc-300">
                            <input
                              type="checkbox"
                              checked={skuEditDraft.sourceLocked}
                              onChange={(e) =>
                                setSkuEditDraft((d) => ({ ...d, sourceLocked: e.target.checked }))
                              }
                            />
                            锁定此规格（不参与自动跟价与全站批量重算）
                          </label>

                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              disabled={savingSku}
                              onClick={() => saveEditSku(p, s.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {savingSku ? "保存中..." : "保存规格与货源"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingSkuId(null)}
                            >
                              取消
                            </Button>
                          </div>
                        </div>
                      );
                    }

                    const stockBadge = formatSkuStockBadge(
                      resolved,
                      pricing?.autoSyncSkuStock
                    );
                    const stockPillCls =
                      stockBadge.tone === "green"
                        ? "border-emerald-500/30 bg-emerald-500/[0.1] text-emerald-700 dark:text-emerald-300"
                        : stockBadge.tone === "red"
                          ? "border-red-500/35 bg-red-500/[0.12] text-red-700 dark:text-red-300"
                          : stockBadge.tone === "amber"
                            ? "border-amber-500/35 bg-amber-500/[0.12] text-amber-800 dark:text-amber-300"
                            : "border-black/[0.08] bg-black/[0.04] text-zinc-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400";

                    return (
                      <div
                        key={s.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                          stockBadge.status === "out_of_stock"
                            ? "border-red-500/30 bg-red-500/[0.04] dark:border-red-500/30 dark:bg-red-500/[0.07]"
                            : "border-black/[0.07] bg-[#faf9f6] hover:border-black/20 dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/20"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <span className="font-bold text-[#09090b] dark:text-white">{s.name}</span>
                          <span className="font-mono text-sm font-extrabold text-[#09090b] dark:text-white">
                            ¥{Number(s.price).toFixed(2)}
                          </span>
                          {s.originalPrice && (
                            <span className="font-mono text-[11px] text-zinc-400 line-through">
                              ¥{Number(s.originalPrice).toFixed(2)}
                            </span>
                          )}
                          {s.durationDays && (
                            <Badge variant="outline">{s.durationDays} 天</Badge>
                          )}
                          {s.newapiQuota && (
                            <Badge variant="outline">Quota {s.newapiQuota}</Badge>
                          )}
                          {p.deliveryType === "CARD" && (() => {
                            const cardCount = s._count?.cardKeys ?? 0;
                            const upstreamCount = s._count?.supplierMaps ?? 0;
                            if (cardCount > 0 || upstreamCount > 0) {
                              return (
                                <Badge variant="green">
                                  卡密库存 {cardCount} 张{upstreamCount > 0 ? " · 已接上游" : ""}
                                </Badge>
                              );
                            }
                            return (
                              <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/[0.1] px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                0 张卡密（前台显示缺货：去「卡密库存」导卡，或点上方编辑改为 MANUAL 代充）
                              </span>
                            );
                          })()}
                          {resolved.url ? (
                            <span className="inline-flex items-center gap-1">
                              <a
                                href={resolved.url}
                                target="_blank"
                                rel="noreferrer noopener"
                                title={
                                  [resolved.shopName, resolved.subVariant, resolved.note, resolved.url]
                                    .filter(Boolean)
                                    .join(" | ")
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/[0.08] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/[0.16] dark:text-emerald-300"
                              >
                                <Store className="h-3 w-3 shrink-0" />
                                进货: {resolved.shopName || "打开店铺"}
                                {resolved.costPrice ? ` · 参考¥${resolved.costPrice}` : ""}
                                {!resolved.isExactSku && (
                                  <span className="opacity-70">(商品默认)</span>
                                )}
                                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                              </a>
                              <span
                                title={stockBadge.checkedTitle}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${stockPillCls}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    stockBadge.tone === "green"
                                      ? "bg-emerald-500"
                                      : stockBadge.tone === "red"
                                        ? "bg-red-500"
                                        : stockBadge.tone === "amber"
                                          ? "bg-amber-500"
                                          : "bg-zinc-400"
                                  }`}
                                />
                                {stockBadge.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => void copyUrl(s.id, resolved.url!)}
                                title="复制进货店铺链接"
                                aria-label="复制进货店铺链接"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-black/[0.08] bg-white text-zinc-500 transition-colors hover:border-black/25 hover:text-[#09090b] cursor-pointer dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
                              >
                                {copiedUrlKey === s.id ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-0.5 text-[11px] text-zinc-400 dark:border-white/10 dark:bg-white/[0.04]">
                              未绑货源链接
                            </span>
                          )}
                          {resolved.subVariant && (
                            <Badge variant="outline">选规格: {resolved.subVariant}</Badge>
                          )}
                          {resolved.locked && (
                            <Badge variant="outline">
                              <Lock className="mr-1 h-2.5 w-2.5" />
                              已锁定跟价
                            </Badge>
                          )}
                          {s.status !== "ACTIVE" && <Badge variant="danger">已停售</Badge>}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startEditSku(p, s)}
                          >
                            <Edit3 className="h-3 w-3" />
                            改价 / 编辑
                          </Button>
                          <button
                            type="button"
                            onClick={() => deleteSku(s)}
                            title="删除规格"
                            aria-label="删除规格"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-zinc-400 transition-colors hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-red-500/15 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Add SKU Row */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    className="max-w-[180px]"
                    placeholder="新 SKU 名称"
                    value={skuForm[p.id]?.name ?? ""}
                    onChange={(e) =>
                      setSkuForm((prev) => ({
                        ...prev,
                        [p.id]: {
                          ...(prev[p.id] ?? { costPrice: "", price: "", originalPrice: "", extra: "" }),
                          name: e.target.value,
                        },
                      }))
                    }
                  />
                  <Input
                    className="max-w-[120px] font-mono"
                    type="number"
                    step="0.01"
                    placeholder={`成本 ¥ (+${pricing?.markupPercent ?? 5}%)`}
                    value={skuForm[p.id]?.costPrice ?? ""}
                    onChange={(e) => {
                      const nextCost = e.target.value;
                      const autoEnabled = pricing?.autoMarkupEnabled ?? true;
                      const markupPct = pricing?.markupPercent ?? 5;
                      const computed = autoEnabled
                        ? calcMarkedUpPrice(nextCost, markupPct)
                        : "";
                      setSkuForm((prev) => {
                        const existing = prev[p.id] ?? {
                          name: "",
                          costPrice: "",
                          price: "",
                          originalPrice: "",
                          extra: "",
                        };
                        return {
                          ...prev,
                          [p.id]: {
                            ...existing,
                            costPrice: nextCost,
                            ...(computed ? { price: computed } : {}),
                          },
                        };
                      });
                    }}
                  />
                  <Input
                    className="max-w-[115px] font-mono"
                    type="number"
                    step="0.01"
                    placeholder="现价 ¥"
                    value={skuForm[p.id]?.price ?? ""}
                    onChange={(e) =>
                      setSkuForm((prev) => ({
                        ...prev,
                        [p.id]: {
                          ...(prev[p.id] ?? { name: "", costPrice: "", originalPrice: "", extra: "" }),
                          price: e.target.value,
                        },
                      }))
                    }
                  />
                  <Input
                    className="max-w-[125px] font-mono"
                    type="number"
                    step="0.01"
                    placeholder="原价 ¥ (选填)"
                    value={skuForm[p.id]?.originalPrice ?? ""}
                    onChange={(e) =>
                      setSkuForm((prev) => ({
                        ...prev,
                        [p.id]: {
                          ...(prev[p.id] ?? { name: "", costPrice: "", price: "", extra: "" }),
                          originalPrice: e.target.value,
                        },
                      }))
                    }
                  />
                  {(p.deliveryType === "SHARED" || p.deliveryType === "NEWAPI") && (
                    <Input
                      className="max-w-[140px] font-mono"
                      type="number"
                      placeholder={
                        p.deliveryType === "SHARED" ? "天数 (如30)" : "Quota (如5000000)"
                      }
                      value={skuForm[p.id]?.extra ?? ""}
                      onChange={(e) =>
                        setSkuForm((prev) => ({
                          ...prev,
                          [p.id]: {
                            ...(prev[p.id] ?? { name: "", costPrice: "", price: "", originalPrice: "" }),
                            extra: e.target.value,
                          },
                        }))
                      }
                    />
                  )}
                  <Button size="sm" variant="secondary" onClick={() => addSku(p)}>
                    <Plus className="h-3.5 w-3.5" />
                    添加 SKU
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
