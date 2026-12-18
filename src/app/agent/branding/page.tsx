"use client";

import * as React from "react";
import { ArrowUpRight, Check, Loader2, Save, Store, Upload, X } from "lucide-react";
import { Button, Card, Input, Textarea } from "@/components/ui/primitives";
import type { AgentBrandConfig } from "@/lib/vip-tiers";

export default function AgentBrandingPage() {
  const [affCode, setAffCode] = React.useState("");
  const [brand, setBrand] = React.useState<AgentBrandConfig>({
    enabled: false,
    shopName: "",
    shopNameEn: "",
    announcement: "",
    wechatId: "",
    qrCodeUrl: "",
    serviceHours: "每日 09:00 - 24:00 实时响应",
    footerNote: "",
  });
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/agent/branding")
      .then((r) => r.json())
      .then((d) => {
        if (d.brand) setBrand(d.brand);
        if (d.affCode) setAffCode(d.affCode);
      });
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

  async function handleUploadQr(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/agent/upload-qr", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "上传失败", true);
      setBrand((prev) => ({ ...prev, qrCodeUrl: d.qrCodeUrl }));
      flash("专属客服二维码已上传保存");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/agent/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brand),
      });
      const d = await res.json();
      if (!res.ok) return flash(d.error || "保存失败", true);
      setBrand(d.brand);
      flash("独立白标店面设置已保存生效");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">独立店面轻白标配置</h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            开启后，通过您推广链接进入的买家将看到您的专属店铺名称、公告和客服微信/二维码，并自动屏蔽主站客服防飞单。
          </p>
        </div>
        {affCode && (
          <a
            href={`/?aff=${affCode}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 py-2 text-xs font-bold hover:border-[#09090b] dark:border-white/15 dark:bg-white/[0.06]"
          >
            预览我的专属前台
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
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

      <form onSubmit={handleSave} className="grid gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-black/[0.08] bg-[#faf9f6] p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                <Store className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-extrabold">开启独立白标店面展示</p>
                <p className="text-[11px] text-zinc-500">
                  买家访问 `/?aff={affCode || "CODE"}` 时自动替换站点标题与远程搭环境微信
                </p>
              </div>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={brand.enabled}
                onChange={(e) => setBrand({ ...brand, enabled: e.target.checked })}
              />
              <div className="h-6 w-11 rounded-full bg-zinc-300 transition-colors peer-checked:bg-emerald-500 dark:bg-zinc-700 after:content-[''] after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">自定义中文店名 {brand.enabled && "*"}</label>
              <Input
                placeholder="例如：星海 AI 会员驿站"
                value={brand.shopName}
                onChange={(e) => setBrand({ ...brand, shopName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">英文店名 (可选)</label>
              <Input
                placeholder="例如：StarOcean AI Hub"
                value={brand.shopNameEn}
                onChange={(e) => setBrand({ ...brand, shopNameEn: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">店铺顶部横幅公告</label>
            <Input
              placeholder="例如：全店支持支付宝自动发货，下单后加店长微信免费远程调试环境！"
              value={brand.announcement}
              onChange={(e) => setBrand({ ...brand, announcement: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">专属售后 / 远程调试微信号</label>
              <Input
                placeholder="填写您自己的微信号（防飞单）"
                value={brand.wechatId}
                onChange={(e) => setBrand({ ...brand, wechatId: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">在线服务时段</label>
              <Input
                placeholder="每日 09:00 - 24:00 实时响应"
                value={brand.serviceHours}
                onChange={(e) => setBrand({ ...brand, serviceHours: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold">页脚版权声明 / 备注 (可选)</label>
            <Textarea
              rows={2}
              placeholder="例如：由认证合作伙伴提供 1v1 售后支持"
              value={brand.footerNote}
              onChange={(e) => setBrand({ ...brand, footerNote: e.target.value })}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "保存中..." : "保存白标配置"}
            </Button>
          </div>
        </Card>

        {/* QR Upload Preview */}
        <Card className="p-6 lg:col-span-4 space-y-4">
          <h2 className="text-sm font-extrabold">专属客服二维码</h2>
          <p className="text-[11px] text-zinc-500">
            上传您的个人微信二维码（PNG / JPG / WEBP，2MB 以内）。如留空，独立店面模式下将不会泄露主站二维码。
          </p>

          <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-black/15 bg-[#faf9f6] p-4 dark:border-white/15 dark:bg-white/[0.03]">
            {brand.qrCodeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.qrCodeUrl}
                alt="Agent WeChat QR"
                className="max-h-44 rounded-xl object-contain"
              />
            ) : (
              <span className="text-xs text-zinc-400">暂未上传微信二维码</span>
            )}
          </div>

          <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/[0.12] bg-white px-4 py-2.5 text-xs font-bold hover:border-[#09090b] dark:border-white/15 dark:bg-white/[0.06]">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "正在上传..." : "选择并上传微信二维码"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={(e) => void handleUploadQr(e)}
            />
          </label>
        </Card>
      </form>
    </div>
  );
}
