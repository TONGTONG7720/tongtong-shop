"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Check, Edit3, Plus, Trash2, X } from "lucide-react";
import { BrandIcon } from "@/components/brand-icon";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface CategoryItem {
  id: string;
  name: string;
  nameEn: string;
  icon: string | null;
  sort: number;
  _count?: { products: number };
}

const ICON_PRESETS = [
  { key: "codex", label: "Codex / OpenAI" },
  { key: "claude", label: "Claude" },
  { key: "grok", label: "Grok" },
  { key: "gemini", label: "Gemini" },
  { key: "muse", label: "Muse" },
  { key: "proxy", label: "住宅 IP" },
  { key: "sms", label: "国外接码" },
  { key: "api", label: "API 官 Key" },
  { key: "cursor", label: "Cursor" },
  { key: "other", label: "通用星标" },
];

export default function AdminCategoriesPage() {
  const [items, setItems] = React.useState<CategoryItem[]>([]);
  const [name, setName] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [icon, setIcon] = React.useState("codex");
  const [sort, setSort] = React.useState("10");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({ name: "", nameEn: "", icon: "other", sort: 0 });
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function flash(msg: string) {
    setError("");
    setNotice(msg);
    setTimeout(() => setNotice((p) => (p === msg ? "" : p)), 2800);
  }

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/admin/categories");
    const data = await res.json();
    if (res.ok) setItems(data.items);
    else setError(data.error || "无权访问");
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/categories")
      .then(async (r) => ({ ok: r.ok, data: await r.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok) setItems(data.items);
        else setError(data.error || "无权访问");
      });
    return () => {
      active = false;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        nameEn: nameEn.trim() || name.trim(),
        icon,
        sort: Number(sort) || 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || "创建失败");
    setName("");
    setNameEn("");
    flash(`已新增分类「${name.trim()}」`);
    void reload();
  }

  function startEdit(c: CategoryItem) {
    setEditingId(c.id);
    setDraft({
      name: c.name,
      nameEn: c.nameEn,
      icon: c.icon || "other",
      sort: c.sort,
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: draft.name.trim(),
        nameEn: draft.nameEn.trim() || draft.name.trim(),
        icon: draft.icon,
        sort: Number(draft.sort) || 0,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      return setError(d.error || "保存失败");
    }
    setEditingId(null);
    flash("分类已更新，前台分类栏实时生效");
    void reload();
  }

  async function nudgeSort(c: CategoryItem, delta: number) {
    await fetch(`/api/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sort: c.sort + delta }),
    });
    void reload();
  }

  async function remove(c: CategoryItem) {
    if (!window.confirm(`确定删除分类「${c.name}」吗？`)) return;
    const res = await fetch(`/api/admin/categories/${c.id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || "删除失败（请先将该分类下的商品移至其他分类）");
      return;
    }
    flash(`已删除分类「${c.name}」`);
    void reload();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">分类与图标管理</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          可视化配置前台商品分类栏名称、矢量图标与展示排序，支持随时在线编辑与一键微调顺序。
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4" />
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

      {/* Create New Category Card */}
      <Card className="p-5 space-y-4">
        <p className="text-xs font-bold">新增前台分类</p>
        <form onSubmit={create} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              required
              placeholder="中文名称（如 Cursor）"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              placeholder="英文名称（选填）"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
            <Input
              type="number"
              placeholder="排序（越小越靠前）"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              新增分类
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold text-zinc-500">选择图标：</span>
            {ICON_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setIcon(p.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                  icon === p.key
                    ? "border-[#09090b] bg-[#09090b] text-white dark:border-white dark:bg-white dark:text-[#09090b]"
                    : "border-black/[0.08] bg-[#faf9f6] text-zinc-600 hover:border-black/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
                }`}
              >
                <BrandIcon brand={p.key} className="h-3.5 w-3.5" />
                {p.label}
              </button>
            ))}
          </div>
        </form>
      </Card>

      {/* Editable Category Grid */}
      <div className="grid gap-3 xl:grid-cols-2">
        {items.map((c) => {
          const isEditing = editingId === c.id;
          if (isEditing) {
            return (
              <Card key={c.id} className="border-[#09090b] p-4 space-y-3 dark:border-white/35">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <Input
                    value={draft.name}
                    onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                    placeholder="中文名"
                  />
                  <Input
                    value={draft.nameEn}
                    onChange={(e) => setDraft((d) => ({ ...d, nameEn: e.target.value }))}
                    placeholder="英文名"
                  />
                  <Input
                    type="number"
                    value={draft.sort}
                    onChange={(e) => setDraft((d) => ({ ...d, sort: Number(e.target.value) }))}
                    placeholder="排序"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, icon: p.key }))}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                        draft.icon === p.key
                          ? "border-[#09090b] bg-[#09090b] text-white dark:border-white dark:bg-white dark:text-[#09090b]"
                          : "border-black/[0.08] bg-[#faf9f6] text-zinc-500 dark:border-white/10 dark:bg-white/[0.04]"
                      }`}
                    >
                      <BrandIcon brand={p.key} className="h-3 w-3" />
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => saveEdit(c.id)}>
                    <Check className="h-3.5 w-3.5" />
                    保存修改
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                    取消
                  </Button>
                </div>
              </Card>
            );
          }

          return (
            <Card key={c.id} className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                  <BrandIcon brand={c.icon || c.name} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold whitespace-nowrap">{c.name}</p>
                    <Badge variant="default" className="whitespace-nowrap shrink-0">
                      {c._count?.products ?? 0} 款商品
                    </Badge>
                  </div>
                  <p className="font-mono text-[11px] text-zinc-400">
                    {c.nameEn} · 排序 #{c.sort}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => void nudgeSort(c, -1)}
                  title="排序前移"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-500 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:border-white/10"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void nudgeSort(c, 1)}
                  title="排序后移"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-500 hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:border-white/10"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <Button size="sm" variant="outline" onClick={() => startEdit(c)}>
                  <Edit3 className="h-3 w-3" />
                  编辑
                </Button>
                <button
                  type="button"
                  onClick={() => void remove(c)}
                  disabled={(c._count?.products ?? 0) > 0}
                  title={
                    (c._count?.products ?? 0) > 0 ? "分类下仍有商品，不可直接删除" : "删除分类"
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] text-zinc-400 hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed dark:border-white/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
