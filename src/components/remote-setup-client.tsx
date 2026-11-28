"use client";

import * as React from "react";
import QRCode from "qrcode";
import { motion, useReducedMotion } from "motion/react";
import {
  Check,
  Copy,
  Clock,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  Laptop,
  CheckCircle2,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BrandIcon } from "@/components/brand-icon";
import { Card } from "@/components/ui/primitives";
import type { RemoteSetupSettings } from "@/server/settings";

const ENVIRONMENTS = [
  {
    brand: "claude",
    name: "Claude Code CLI",
    desc: "Node 环境、CLI 安装、网络代理调优与 API / Pro 账号登录全套配好",
  },
  {
    brand: "openai",
    name: "OpenAI Codex & ChatGPT",
    desc: "Codex CLI / ChatGPT 客户端与网页环境调试，登录即问即用",
  },
  {
    brand: "cursor",
    name: "Cursor / VS Code AI",
    desc: "IDE 编辑器插件、MCP 配置与自定义中转模型一键接入",
  },
  {
    brand: "gemini",
    name: "New-API 密钥与环境变量",
    desc: "Windows / macOS 环境变量写入、兑换码充值与终端连通实测",
  },
];

const STEPS = [
  {
    num: "01",
    title: "下单获取订单号",
    desc: "在本站购买任意 AI 会员或 API 额度套餐，即可自动享受免费远程环境搭建权益。",
  },
  {
    num: "02",
    title: "扫码添加技术好友",
    desc: "扫描左侧二维码（或复制微信号）添加好友，发送您的订单号与电脑系统（Win / Mac）。",
  },
  {
    num: "03",
    title: "1 对 1 远程装好测通",
    desc: "打开 ToDesk / 向日葵，工程师全程桌面可视协助配置，直到您能顺利对话写代码为止。",
  },
];

export function RemoteSetupClient({
  settings,
  orderNo,
}: {
  settings: RemoteSetupSettings;
  orderNo?: string | null;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [fallbackQr, setFallbackQr] = React.useState("");
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (settings.qrCodeUrl) return;
    const payload = settings.wechatId
      ? `WeChat: ${settings.wechatId} | Remote AI Setup`
      : "https://example.com/remote-setup";
    QRCode.toDataURL(payload, {
      width: 260,
      margin: 2,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then(setFallbackQr)
      .catch(() => {});
  }, [settings.qrCodeUrl, settings.wechatId]);

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  const qrSrc = settings.qrCodeUrl || fallbackQr;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回商店首页
      </Link>

      {/* Top Editorial Intro */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="max-w-3xl space-y-3"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1 text-xs font-medium">
          <span className="h-2 w-2 rounded-full bg-[#10A37F]" />
          <span>本店独家免费附赠 · 1 对 1 远程技术支持</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
          {settings.title}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)] sm:text-base">
          {settings.subtitle}
        </p>
      </motion.div>

      {/* Main Split: Left Obsidian QR Concierge Card + Right Steps & Environments */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left: Flagship QR Card */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.06 }}
          className="min-w-0 lg:col-span-5"
        >
          <div className="relative overflow-hidden rounded-[26px] border border-white/12 bg-[#0b0d13] p-5 sm:p-7 text-zinc-100 shadow-[0_28px_65px_-22px_rgba(0,0,0,0.5)]">
            <div
              className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full blur-3xl"
              style={{
                background: "radial-gradient(circle, rgba(217,119,87,0.28), transparent 70%)",
              }}
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full blur-3xl"
              style={{
                background: "radial-gradient(circle, rgba(16,163,127,0.22), transparent 70%)",
              }}
            />

            <div className="relative space-y-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-zinc-200">
                  <Sparkles className="h-3 w-3 text-[#E58A6C]" />
                  VIP REMOTE CONCIERGE
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#24D1A5]">
                  <span className="h-2 w-2 rounded-full bg-[#24D1A5] animate-pulse" />
                  在线接单
                </span>
              </div>

              {/* Crisp White QR Frame */}
              <div className="flex flex-col items-center">
                <div className="relative rounded-2xl bg-white p-3.5 shadow-[0_14px_40px_-10px_rgba(0,0,0,0.6)]">
                  {qrSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrSrc}
                      alt="扫码添加客服好友进行远程安装调试"
                      className="h-44 w-44 sm:h-56 sm:w-56 rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center text-xs text-zinc-500">
                      二维码加载中...
                    </div>
                  )}
                </div>
                <p className="mt-3 text-center text-xs font-medium text-zinc-200">
                  微信扫一扫添加好友 · 免费远程装机调试
                </p>
                {!settings.qrCodeUrl && (
                  <p className="mt-1 text-center text-[11px] text-amber-300/85">
                    （演示占位码：管理员可在后台「系统设置 → 远程协助」一键上传真实微信二维码）
                  </p>
                )}
              </div>

              {/* Order Number Quick Remark Pill (if redirected from an order) */}
              {orderNo && (
                <div className="rounded-2xl border border-[#10A37F]/35 bg-[#10A37F]/12 p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#24D1A5]">
                      加好友推荐备注（已自动填入订单号）
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs font-semibold text-white">
                      订单 {orderNo} 预约免费远程搭建
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy("order", `订单 ${orderNo} 预约免费远程搭建`)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#09090b] hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    {copiedKey === "order" ? (
                      <>
                        <Check className="h-3 w-3 text-[#10A37F]" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        复制备注
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Copyable WeChat ID + Meta */}
              <div className="space-y-2.5 border-t border-white/10 pt-5 text-xs">
                {settings.wechatId && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                    <span className="text-zinc-400">
                      微信号：<strong className="font-mono text-white">{settings.wechatId}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copy("wechat", settings.wechatId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20 transition-colors cursor-pointer"
                    >
                      {copiedKey === "wechat" ? (
                        <>
                          <Check className="h-3 w-3 text-[#24D1A5]" />
                          已复制
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          复制微信号
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 text-zinc-400">
                  <Clock className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                  <span>服务时间：{settings.serviceHours}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-400">
                  <MonitorSmartphone className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                  <span>支持远程软件：{settings.supportTools}</span>
                </div>
                {settings.note && (
                  <p className="rounded-xl bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-zinc-300">
                    {settings.note}
                  </p>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right: 3-Step Flow + Supported Environments + Safety */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <Card className="p-4 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-[var(--foreground)]" />
              <h2 className="font-bold text-base">三步极速上手流程</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {STEPS.map((s) => (
                <div
                  key={s.num}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/55 p-4 space-y-2"
                >
                  <span className="font-mono text-xs font-bold text-[var(--muted-foreground)]">
                    STEP {s.num}
                  </span>
                  <h3 className="font-semibold text-sm">{s.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{s.desc}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 sm:p-6 space-y-4">
            <h2 className="font-bold text-base">免费帮您搭建调试以下全部环境</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {ENVIRONMENTS.map((env) => (
                <div
                  key={env.name}
                  className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)]/55 p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]">
                    <BrandIcon brand={env.brand} className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-sm">{env.name}</p>
                    <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                      {env.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10A37F]/12 text-[#10A37F]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-sm text-[var(--foreground)]">
                  全程桌面可视 · 安全放心
                </p>
                <p className="text-[var(--muted-foreground)]">
                  远程过程您可实时查看每一步操作并随时一键断开，绝不索要与 AI 配置无关的任何密码。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-[var(--muted-foreground)]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10A37F]" />
                Windows
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10A37F]" />
                macOS
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
