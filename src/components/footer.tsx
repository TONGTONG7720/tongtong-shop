import { Terminal, ShieldAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";

export function Footer({
  siteName,
  logoUrl,
  disclaimer,
}: {
  siteName: string;
  logoUrl?: string;
  disclaimer: string;
}) {
  const resolvedLogo = logoUrl || "/logo.jpg";
  return (
    <footer className="relative mt-20 border-t border-[var(--border)] bg-[var(--card)]/50 backdrop-blur-md">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgba(217,119,87,0.45), rgba(16,163,127,0.45), transparent)",
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-2.5">
              {resolvedLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolvedLogo}
                  alt={siteName}
                  className="h-8 w-8 rounded-full object-cover object-top ring-2 ring-[#D97757]/40"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#D97757] to-[#10A37F] text-white">
                  <Terminal className="h-4 w-4" />
                </span>
              )}
              <span className="brand-shine-text font-bold tracking-tight">{siteName}</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted-foreground)] max-w-sm">
              面向 AI 开发者与高阶用户的自动化会员订阅、Team 拼车席位、官方代充与 New-API 中转算力平台。
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[10px] text-[var(--muted-foreground)]">
              {["Claude Code", "Codex CLI", "ChatGPT Plus", "New-API", "24/7 Auto"].map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[var(--border)] bg-[var(--background)]/50 px-2 py-0.5"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-xs sm:grid-cols-3 md:col-span-7">
            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--foreground)]">交易服务</p>
              <div className="flex flex-col gap-2 text-[var(--muted-foreground)]">
                <Link href="/" className="hover:text-[var(--primary)] transition-colors">
                  全部商品 / Store
                </Link>
                <Link href="/query" className="hover:text-[var(--primary)] transition-colors">
                  订单查询 / Lookup
                </Link>
                <Link href="/user/seats" className="hover:text-[var(--primary)] transition-colors">
                  共享座位 / Seats
                </Link>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--foreground)]">代理与文档</p>
              <div className="flex flex-col gap-2 text-[var(--muted-foreground)]">
                <Link href="/user/affiliate" className="hover:text-[var(--primary)] transition-colors">
                  推广返佣 / Affiliate
                </Link>
                <Link href="/faq" className="hover:text-[var(--primary)] transition-colors">
                  常见问题 / FAQ
                </Link>
                <Link href="/announcements" className="hover:text-[var(--primary)] transition-colors">
                  系统公告 / News
                </Link>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--foreground)]">售后支持</p>
              <div className="flex flex-col gap-2 text-[var(--muted-foreground)]">
                <Link href="/tickets/new" className="hover:text-[var(--primary)] transition-colors">
                  提交工单 / Support
                </Link>
                <Link href="/login" className="hover:text-[var(--primary)] transition-colors">
                  会员登录 / Sign In
                </Link>
                <Link href="/register" className="hover:text-[var(--primary)] transition-colors">
                  注册账号 / Register
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted-foreground)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 text-[#D97757] shrink-0" />
            <span>{disclaimer}</span>
          </div>
          <span className="font-mono text-[11px]">© {new Date().getFullYear()} {siteName}</span>
        </div>
      </div>
    </footer>
  );
}
