"use client";

import * as React from "react";
import { Check, Edit3, Plus, Search, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

interface ArticleItem {
  id: string;
  type: "FAQ" | "TUTORIAL";
  title: string;
  titleEn: string;
  content: string;
  contentEn?: string;
  sort: number;
  published: boolean;
}

const SELECT_CLS =
  "h-10 rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3 text-sm text-[var(--foreground)] outline-none focus:border-[#09090b] dark:border-white/12 dark:bg-[#141722] dark:text-zinc-100";

export default function AdminArticlesPage() {
  const [items, setItems] = React.useState<ArticleItem[]>([]);
  const [typeFilter, setTypeFilter] = React.useState<"all" | "FAQ" | "TUTORIAL">("all");
  const [searchQ, setSearchQ] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);

  const [type, setType] = React.useState<"FAQ" | "TUTORIAL">("FAQ");
  const [title, setTitle] = React.useState("");
  const [titleEn, setTitleEn] = React.useState("");
  const [content, setContent] = React.useState("");
  const [sort, setSort] = React.useState("10");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({
    type: "FAQ" as "FAQ" | "TUTORIAL",
    title: "",
    titleEn: "",
    content: "",
    sort: 0,
    published: true,
  });
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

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

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/admin/articles");
    if (res.ok) setItems((await res.json()).items);
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/articles")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setItems(d.items);
      });
    return () => {
      active = false;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        title: title.trim(),
        titleEn: titleEn.trim() || title.trim(),
        content: content.trim(),
        contentEn: content.trim(),
        sort: Number(sort) || 0,
      }),
    });
    if (!res.ok) return flash("创建失败", true);
    setTitle("");
    setTitleEn("");
    setContent("");
    setShowCreate(false);
    flash("文档已发布至前台知识中心");
    void reload();
  }

  function startEdit(a: ArticleItem) {
    setEditingId(a.id);
    setDraft({
      type: a.type,
      title: a.title,
      titleEn: a.titleEn,
      content: a.content,
      sort: a.sort,
      published: a.published,
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: draft.type,
        title: draft.title.trim(),
        titleEn: draft.titleEn.trim() || draft.title.trim(),
        content: draft.content.trim(),
        sort: Number(draft.sort) || 0,
        published: draft.published,
      }),
    });
    if (!res.ok) return flash("保存失败", true);
    setEditingId(null);
    flash("FAQ / 教程内容已更新");
    void reload();
  }

  async function remove(a: ArticleItem) {
    if (!window.confirm(`确定删除「${a.title}」吗？`)) return;
    await fetch(`/api/admin/articles/${a.id}`, { method: "DELETE" });
    flash("文章已删除");
    void reload();
  }

  const filtered = items.filter((a) => {
    if (typeFilter !== "all" && a.type !== typeFilter) return false;
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">FAQ 与接入教程管理</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            统一维护首页知识中心与 `/faq` 独立文档库中的常见问题和进阶图文教程，支持随时编辑与排序。
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showCreate ? "收起新建" : "新建 FAQ / 教程"}
        </Button>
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

      {showCreate && (
        <Card className="p-5 space-y-4">
          <p className="text-sm font-bold">新建文档内容</p>
          <form onSubmit={create} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <select
                className={SELECT_CLS}
                value={type}
                onChange={(e) => setType(e.target.value as never)}
              >
                <option value="FAQ">FAQ 常见问题</option>
                <option value="TUTORIAL">TUTORIAL 接入教程</option>
              </select>
              <Input
                required
                className="sm:col-span-2"
                placeholder="标题（中文）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                type="number"
                placeholder="排序值"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              />
            </div>
            <Input
              placeholder="标题（英文，选填）"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
            />
            <Textarea
              required
              rows={5}
              placeholder="正文内容（支持 Markdown 格式与代码块）"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="submit">保存并发布</Button>
              <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                取消
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white p-2.5 dark:border-white/10 dark:bg-[#10121a]">
        <div className="flex gap-1">
          {(
            [
              { key: "all", label: `全部 (${items.length})` },
              { key: "FAQ", label: `FAQ 问答 (${items.filter((i) => i.type === "FAQ").length})` },
              {
                key: "TUTORIAL",
                label: `接入教程 (${items.filter((i) => i.type === "TUTORIAL").length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTypeFilter(t.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                typeFilter === t.key
                  ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                  : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="搜索标题或正文关键词..."
            className="h-9 w-full rounded-xl border border-black/[0.09] bg-[#faf9f6] pl-8 pr-3 text-xs outline-none focus:border-[#09090b] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
          />
        </div>
      </div>

      {/* Articles List */}
      <div className="space-y-3">
        {filtered.map((a) => {
          const isEditing = editingId === a.id;
          return (
            <Card key={a.id} className="p-5 space-y-3">
              {isEditing ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <select
                      className={SELECT_CLS}
                      value={draft.type}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, type: e.target.value as "FAQ" | "TUTORIAL" }))
                      }
                    >
                      <option value="FAQ">FAQ 常见问题</option>
                      <option value="TUTORIAL">TUTORIAL 接入教程</option>
                    </select>
                    <Input
                      className="sm:col-span-2"
                      value={draft.title}
                      onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                      placeholder="中文标题"
                    />
                    <Input
                      type="number"
                      value={draft.sort}
                      onChange={(e) => setDraft((d) => ({ ...d, sort: Number(e.target.value) }))}
                      placeholder="排序"
                    />
                  </div>
                  <Textarea
                    rows={5}
                    value={draft.content}
                    onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.published}
                        onChange={(e) => setDraft((d) => ({ ...d, published: e.target.checked }))}
                      />
                      前台公开展示
                    </label>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => void saveEdit(a.id)}>
                        <Check className="h-3.5 w-3.5" />
                        保存修改
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        取消
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={a.type === "TUTORIAL" ? "default" : "green"}>{a.type}</Badge>
                      <h3 className="text-sm font-bold">{a.title}</h3>
                      <span className="font-mono text-[10px] text-zinc-400">#{a.sort}</span>
                      {!a.published && <Badge variant="danger">已隐藏</Badge>}
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2 whitespace-pre-wrap dark:text-zinc-400">
                      {a.content}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => startEdit(a)}>
                      <Edit3 className="h-3 w-3" />
                      编辑
                    </Button>
                    <button
                      type="button"
                      onClick={() => void remove(a)}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-black/[0.08] text-zinc-400 hover:border-red-500/30 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:border-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
