"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

interface MeProfile {
  email: string;
  nickname: string | null;
  role: string;
  affCode: string;
  emailVerified?: boolean;
  customCommissionRate?: string | null;
  createdAt?: string;
}

function getPwdStrength(pwd: string): { level: number; label: string } {
  if (!pwd) return { level: 0, label: "" };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (score <= 1) return { level: 1, label: "偏弱" };
  if (score === 2) return { level: 2, label: "中等" };
  return { level: 3, label: "高强度" };
}

export default function UserSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = React.useState<MeProfile | null>(null);
  const [nickname, setNickname] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [showCurrentPwd, setShowCurrentPwd] = React.useState(false);
  const [showNewPwd, setShowNewPwd] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d.user) return;
        setProfile(d.user);
        if (d.user.nickname) setNickname(d.user.nickname);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function copyAff() {
    if (!profile?.affCode) return;
    try {
      await navigator.clipboard.writeText(profile.affCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "保存失败");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setMsg("账号资料已更新");
      router.refresh();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSaving(false);
    }
  }

  const strength = getPwdStrength(newPassword);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
          账号资料与安全设置
        </h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          管理您的展示昵称、查看实名绑定状态与专属邀请码，或随时更新账号登录密码。
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 5 Cols: Account Security Passport (No non-password <input> here!) */}
        <Card className="p-6 space-y-5 lg:col-span-5 bg-gradient-to-br from-white via-[#fbfaf7] to-[#f4f1ea] dark:from-[#141722] dark:via-[#10121b] dark:to-[#0a0c12]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#09090b] font-mono text-lg font-extrabold text-white dark:bg-white dark:text-[#09090b]">
              {(nickname || profile?.email || "U").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold text-[#09090b] dark:text-white">
                {nickname || profile?.nickname || profile?.email || "加载中..."}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant={profile?.emailVerified ? "green" : "default"}>
                  {profile?.emailVerified ? "邮箱已认证" : "标准会员"}
                </Badge>
                {profile?.role && <Badge variant="outline">{profile.role}</Badge>}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-black/[0.06] pt-4 text-xs dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] bg-white/80 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                绑定邮箱
              </span>
              <span
                title={profile?.email ?? ""}
                className="min-w-0 truncate text-right font-mono font-semibold text-[#09090b] dark:text-zinc-100"
              >
                {profile?.email ?? "-"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] bg-white/80 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                专属邀请码
              </span>
              <button
                type="button"
                onClick={() => void copyAff()}
                className="inline-flex shrink-0 items-center gap-1.5 font-mono font-bold text-[#09090b] hover:underline cursor-pointer dark:text-white"
              >
                <span>{profile?.affCode ?? "-"}</span>
                {copiedCode ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3 text-zinc-400" />
                )}
              </button>
            </div>

            {profile?.createdAt && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] bg-white/80 px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  注册时间
                </span>
                <span className="shrink-0 font-mono text-zinc-600 dark:text-zinc-300">
                  {profile.createdAt.slice(0, 10)}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-black/[0.06] bg-white/75 p-3.5 text-[11px] leading-relaxed text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400">
            密码采用 bcrypt 加盐单向加密存储。如忘记当前密码，可直接通过{" "}
            <Link href="/forgot-password" className="font-bold text-[#09090b] underline dark:text-white">
              邮箱验证码重置密码
            </Link>
            。
          </div>
        </Card>

        {/* Right 7 Cols: Profile & Password Form (Nickname Input MUST stay first non-password input) */}
        <Card className="p-6 sm:p-7 lg:col-span-7">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#09090b] dark:text-zinc-200">
                <UserIcon className="h-3.5 w-3.5" />
                展示昵称
              </label>
              <Input
                placeholder="输入展示昵称（如：AI 开发者）"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
              <p className="text-[11px] text-zinc-400">该昵称将展示在导航栏与工单对话界面。</p>
            </div>

            <div className="border-t border-black/[0.06] pt-5 space-y-4 dark:border-white/[0.08]">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#09090b] dark:text-zinc-200">
                  <Lock className="h-3.5 w-3.5" />
                  修改登录密码（可选）
                </p>
                <span className="text-[11px] text-zinc-400">不改密请留空</span>
              </div>

              <div className="relative flex items-center">
                <Input
                  type={showCurrentPwd ? "text" : "password"}
                  placeholder="当前密码"
                  className="pr-10"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd((v) => !v)}
                  className="absolute right-3 text-zinc-400 hover:text-[#09090b] cursor-pointer dark:hover:text-white"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="space-y-2">
                <div className="relative flex items-center">
                  <Input
                    type={showNewPwd ? "text" : "password"}
                    placeholder="新密码（至少 6 位）"
                    className="pr-10"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    className="absolute right-3 text-zinc-400 hover:text-[#09090b] cursor-pointer dark:hover:text-white"
                    aria-label="Toggle new password visibility"
                  >
                    {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {newPassword.length > 0 && (
                  <div className="flex items-center gap-2">
                    <div className="grid flex-1 grid-cols-3 gap-1.5">
                      {[1, 2, 3].map((lvl) => (
                        <span
                          key={lvl}
                          className={`h-1 rounded-full transition-colors ${
                            strength.level >= lvl
                              ? "bg-[#09090b] dark:bg-white"
                              : "bg-black/[0.08] dark:bg-white/10"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-medium text-zinc-500">{strength.label}</span>
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {msg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Check className="h-4 w-4 shrink-0" />
                <span>{msg}</span>
              </div>
            )}

            <div className="flex items-center justify-end border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <Button type="submit" disabled={saving}>
                {saving ? "保存中..." : "保存更改"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
