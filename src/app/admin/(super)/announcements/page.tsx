"use client";

import * as React from "react";
import { Check, Edit3, Eye, EyeOff, Pin, Plus, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

interface AnnouncementItem {
  id: string;
  title: string;
  titleEn: string;
  content: string;
  contentEn?: string | null;
  pinned: boolean;
  published: boolean;
  createdAt?: string;
}

export default function AdminAnnouncementsPage() {
  const [items, setItems] = React.useState<AnnouncementItem[]>([]);
  const [filter, setFilter] = React.useState<"all" | "pinned" | "normal">("all");
  const [showCreate, setShowCreate] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [titleEn, setTitleEn] = React.useState("");
  const [content, setContent] = React.useState("");
  const [pinned, setPinned] = React.useState(true);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({
    title: "",
    titleEn: "",
    content: "",
    pinned: false,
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
    const res = await fetch("/api/admin/announcements");
    if (res.ok) setItems((await res.json()).items);
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/announcements")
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
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        titleEn: titleEn.trim() || title.trim(),
        content: content.trim(),
        contentEn: content.trim(),
        pinned,
      }),
    });
    if (!res.ok) return flash("发布失败", true);
    setTitle("");
    setTitleEn("");
    setContent("");
    setShowCreate(false);
    flash("新公告已发布至前台");
    void reload();
  }

  function startEdit(a: AnnouncementItem) {
    setEditingId(a.id);
    setDraft({
      title: a.title,
      titleEn: a.titleEn,
      content: a.content,
      pinned: a.pinned,
      published: a.published,
    });
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draft.title.trim(),
        titleEn: draft.titleEn.trim() || draft.title.trim(),
        content: draft.content.trim(),
        pinned: draft.pinned,
        published: draft.published,
      }),
    });
    if (!res.ok) return flash("保存失败", true);
    setEditingId(null);
    flash("公告内容已更新");
    void reload();
  }

  async function quickPatch(id: string, patch: Record<string, unknown>, msg: string) {
    const res = await fetch(`/api/admin/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      flash(msg);
      void reload();
    }
  }

  async function remove(a: AnnouncementItem) {
    if (!window.confirm(`确定删除公告「${a.title}」吗？`)) return;
    await fetch(`/api/admin/announcements/${a.id}`, { method: "DELETE" });
    flash("公告已删除");
    void reload();
  }

  const filtered = items.filter((a) => {
    if (filter === "pinned") return a.pinned;
    if (filter === "normal") return !a.pinned;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">公告与动态管理</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            置顶公告将自动显示在商店首页通栏，支持随时在线编辑正文、切换置顶或隐藏下线。
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showCreate ? "收起发布" : "发布新公告"}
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
          <p className="text-sm font-bold">发布新公告</p>
          <form onSubmit={create} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                required
                placeholder="公告标题（中文）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                placeholder="公告标题（英文，选填）"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </div>
            <Textarea
              required
              rows={4}
              placeholder="公告正文内容（包含 WELCOME10 或 远程 字样将自动在前台展示快捷按钮）"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                />
                置顶展示在商店首页顶部通栏
              </label>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                  取消
                </Button>
                <Button type="submit">立即发布</Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* Filter Bar */}
      <div className="flex gap-1 rounded-2xl border border-black/[0.08] bg-white p-2 w-fit dark:border-white/10 dark:bg-[#10121a]">
        {(
          [
            { key: "all", label: `全部 (${items.length})` },
            { key: "pinned", label: `置顶 (${items.filter((i) => i.pinned).length})` },
            { key: "normal", label: "普通动态" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === t.key
                ? "bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]"
                : "text-zinc-500 hover:bg-black/[0.04] dark:text-zinc-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Announcements List */}
      <div className="space-y-3">
        {filtered.map((a) => {
          const isEditing = editingId === a.id;
          return (
            <Card key={a.id} className="p-5 space-y-3">
              {isEditing ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={draft.title}
                      onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                      placeholder="中文标题"
                    />
                    <Input
                      value={draft.titleEn}
                      onChange={(e) => setDraft((d) => ({ ...d, titleEn: e.target.value }))}
                      placeholder="英文标题"
                    />
                  </div>
                  <Textarea
                    rows={4}
                    value={draft.content}
                    onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.pinned}
                          onChange={(e) => setDraft((d) => ({ ...d, pinned: e.target.checked }))}
                        />
                        置顶首页
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.published}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, published: e.target.checked }))
                          }
                        />
                        公开发布
                      </label>
                    </div>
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
                      <h3 className="text-sm font-bold">{a.title}</h3>
                      {a.pinned && <Badge variant="default">置顶</Badge>}
                      <Badge variant={a.published ? "green" : "danger"}>
                        {a.published ? "已发布" : "已隐藏"}
                      </Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600 whitespace-pre-wrap dark:text-zinc-400">
                      {a.content}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void quickPatch(
                          a.id,
                          { pinned: !a.pinned },
                          a.pinned ? "已取消置顶" : "已设为置顶公告"
                        )
                      }
                    >
                      <Pin className="h-3 w-3" />
                      {a.pinned ? "取消置顶" : "置顶"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void quickPatch(
                          a.id,
                          { published: !a.published },
                          a.published ? "公告已下线隐藏" : "公告已重新发布"
                        )
                      }
                    >
                      {a.published ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      {a.published ? "隐藏" : "发布"}
                    </Button>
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
