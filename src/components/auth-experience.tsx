"use client";

import { HumanVerifyModal, type HumanVerifyPayload } from "@/components/human-verify-modal";

import * as React from "react";
import { useRouter as useNextRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useTheme } from "next-themes";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MonitorSmartphone,
  Moon,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  User,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";

export type AuthMode = "login" | "register" | "reset";

const ROTATING_TOOLS = [
  "Claude Code CLI",
  "OpenAI Codex",
  "ChatGPT Plus",
  "Cursor IDE",
  "New-API 额度",
];

const LIVE_SETUP_STAGES = [
  {
    code: "01",
    label: "检测电脑环境与网络节点 (Win / macOS)",
    labelEn: "Inspect OS, Node.js & proxy environment",
    meta: "1.2s",
    cmd: "$ node -v && env-check --ready",
    out: "✓ Node v22.14 · TLS 1.3 直连通道就绪",
  },
  {
    code: "02",
    label: "1v1 远程安装 CLI 并写入专属密钥",
    labelEn: "Install CLI & configure verified keys",
    meta: "3.4s",
    cmd: "$ npm i -g @anthropic-ai/claude-code && set-key",
    out: "✓ Claude Code / Codex 环境变量已自动注入",
  },
  {
    code: "03",
    label: "现场实测对话与代码补全 100% 可用",
    labelEn: "Verify live chat & coding completion",
    meta: "就绪",
    cmd: '$ codex --model gpt-6.2-astra "Hello"',
    out: "✓ Connected · GPT-6.2 Astra / Claude 5.5 就绪 (126ms)",
  },
];

const emptySubscribe = () => () => {};

function getPasswordStrength(pwd: string): { level: number; label: string; color: string } {
  if (!pwd) return { level: 0, label: "", color: "bg-zinc-200" };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (score <= 1) return { level: 1, label: "偏弱", color: "bg-zinc-400" };
  if (score === 2) return { level: 2, label: "中等", color: "bg-zinc-700 dark:bg-zinc-300" };
  return { level: 3, label: "高强度", color: "bg-[#09090b] dark:bg-white" };
}

export function AuthExperience({
  initialMode = "login",
  siteName = "瞳瞳 super shop",
  logoUrl = "/logo.jpg",
  captchaEnabled = true,
  turnstileEnabled = false,
  turnstileSiteKey = "",
  agentInviteCode,
  agentInviteMentor,
}: {
  initialMode?: AuthMode;
  siteName?: string;
  logoUrl?: string;
  captchaEnabled?: boolean;
  turnstileEnabled?: boolean;
  turnstileSiteKey?: string;
  agentInviteCode?: string;
  agentInviteMentor?: string;
}) {
  const router = useRouter();
  const nextRouter = useNextRouter();
  const locale = useLocale();
  const isEn = locale === "en";
  const { resolvedTheme, setTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [toolIdx, setToolIdx] = React.useState(0);
  const [stageIdx, setStageIdx] = React.useState(0);

  // Form states
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [nickname, setNickname] = React.useState("");
  const [code, setCode] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [countdown, setCountdown] = React.useState(0);
  const [sendingCode, setSendingCode] = React.useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = React.useState(false);
  const [verifyError, setVerifyError] = React.useState("");
  const [devCodeHint, setDevCodeHint] = React.useState("");
  const [error, setError] = React.useState("");
  const [successMsg, setSuccessMsg] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  // Interactive spotlight & 3D card tilt on left stage
  const stageRef = React.useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(320);
  const mouseY = useMotionValue(260);
  const tiltXRaw = useMotionValue(0);
  const tiltYRaw = useMotionValue(0);
  const tiltX = useSpring(tiltXRaw, { stiffness: 180, damping: 24 });
  const tiltY = useSpring(tiltYRaw, { stiffness: 180, damping: 24 });
  const spotlightBg = useMotionTemplate`radial-gradient(460px circle at ${mouseX}px ${mouseY}px, rgba(255,255,255,0.09), transparent 72%)`;

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (prefersReducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    const nx = (x / rect.width - 0.5) * 2;
    const ny = (y / rect.height - 0.5) * 2;
    tiltYRaw.set(nx * 5);
    tiltXRaw.set(-ny * 5);
  }

  function handleStagePointerLeave() {
    tiltXRaw.set(0);
    tiltYRaw.set(0);
  }

  // Smooth rotating keywords + live setup simulator timer
  React.useEffect(() => {
    if (prefersReducedMotion) return;
    const t1 = setInterval(() => {
      setToolIdx((prev) => (prev + 1) % ROTATING_TOOLS.length);
    }, 2800);
    const t2 = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % LIVE_SETUP_STAGES.length);
    }, 3400);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [prefersReducedMotion]);

  // Verification code countdown
  React.useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setSuccessMsg("");
    setDevCodeHint("");
    if (typeof window !== "undefined") {
      const prefix = locale === "en" ? "/en" : "";
      const targetPath =
        nextMode === "login"
          ? `${prefix}/login`
          : nextMode === "register"
            ? `${prefix}/register`
            : `${prefix}/forgot-password`;
      window.history.replaceState(null, "", targetPath);
    }
  }

  function toggleLocale() {
    const nextLocale = locale === "zh" ? "en" : "zh";
    const target =
      mode === "login"
        ? "/login"
        : mode === "register"
          ? "/register"
          : "/forgot-password";
    router.replace(target, { locale: nextLocale });
  }

  async function submitSendCode(verifyPayload?: HumanVerifyPayload): Promise<boolean> {
    setError("");
    setSuccessMsg("");
    setVerifyError("");
    if (!email.includes("@")) {
      setError(isEn ? "Please enter a valid email address first." : "请先输入有效的电子邮箱");
      return false;
    }
    setSendingCode(true);
    try {
      const purpose = mode === "reset" ? "RESET_PASSWORD" : "REGISTER";
      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          purpose,
          ...(verifyPayload?.type === "slider" ? { captcha: verifyPayload.captcha } : {}),
          ...(verifyPayload?.type === "turnstile"
            ? { turnstileToken: verifyPayload.turnstileToken }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "CAPTCHA_FAILED") {
          setVerifyError(
            data.error || (isEn ? "Verification failed, please try again." : "人机验证未通过，请重试")
          );
          return false;
        }
        setError(data.error || (isEn ? "Failed to send code" : "验证码发送失败"));
        setVerifyModalOpen(false);
        return false;
      }
      setCountdown(60);
      setVerifyError("");
      if (data.devCode) {
        setDevCodeHint(
          isEn ? `Dev verification code: ${data.devCode}` : `开发环境验证码：${data.devCode}`
        );
      } else {
        setSuccessMsg(
          isEn ? "Verification code sent to your inbox." : "验证码已发送至您的邮箱，请注意查收"
        );
      }
      return true;
    } catch {
      setError(isEn ? "Network error, please retry." : "网络异常，请稍后重试");
      setVerifyModalOpen(false);
      return false;
    } finally {
      setSendingCode(false);
    }
  }

  function handleSendCode() {
    setError("");
    setSuccessMsg("");
    setVerifyError("");
    if (!email.includes("@")) {
      setError(isEn ? "Please enter a valid email address first." : "请先输入有效的电子邮箱");
      return;
    }
    const useTurnstile = turnstileEnabled && Boolean(turnstileSiteKey);
    if (useTurnstile || captchaEnabled) {
      setVerifyModalOpen(true);
      return;
    }
    void submitSendCode();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || (isEn ? "Sign in failed" : "邮箱或密码错误"));
          return;
        }
        if (data.user?.role === "ADMIN" || data.user?.role === "STAFF") {
          nextRouter.push(data.user.role === "STAFF" ? "/admin/orders" : "/admin");
          nextRouter.refresh();
        } else if (data.user?.role === "AGENT" || data.user?.role === "SUPER_AGENT") {
          nextRouter.push("/agent");
          nextRouter.refresh();
        } else {
          router.push("/user");
          router.refresh();
        }
        return;
      }

      if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            nickname,
            code,
            password,
            agentInviteCode: agentInviteCode || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || (isEn ? "Registration failed" : "注册失败，请检查验证码"));
          return;
        }
        if (data.user?.role === "AGENT" || data.user?.role === "SUPER_AGENT") {
          nextRouter.push("/agent");
          nextRouter.refresh();
        } else {
          router.push("/user");
          router.refresh();
        }
        return;
      }

      // Reset password
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (isEn ? "Password reset failed" : "重置失败，请核对验证码"));
        return;
      }
      setPassword("");
      setCode("");
      switchMode("login");
      setSuccessMsg(isEn ? "Password updated! Please sign in." : "密码已重置成功，请使用新密码登录");
    } catch {
      setError(isEn ? "Network error" : "网络连接失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  const pwdStrength = getPasswordStrength(password);
  const currentStage = LIVE_SETUP_STAGES[stageIdx];
  const isDark = mounted ? resolvedTheme === "dark" : false;

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-[#f7f6f2] text-[#09090b] selection:bg-[#09090b] selection:text-white dark:bg-[#06070b] dark:text-zinc-100">
      {/* Subtle full-viewport architectural grid */}
      <div className="bg-tech-grid pointer-events-none fixed inset-0 opacity-45 dark:opacity-25" />

      {/* Top Minimal Floating Navigation Strip */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1380px] items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
        <Link
          href="/"
          className="group inline-flex min-w-0 max-w-[65vw] items-center gap-2.5 rounded-full border border-black/[0.08] bg-white/90 py-1.5 pl-2 pr-4 text-xs font-semibold text-[#09090b] shadow-[0_6px_20px_-10px_rgba(9,9,11,0.16)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-black/20 sm:max-w-none dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#09090b] text-white transition-transform duration-200 group-hover:-translate-x-0.5 dark:bg-white dark:text-[#09090b]">
            <ArrowLeft className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">{isEn ? `Back to ${siteName}` : `返回 ${siteName}`}</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/remote-setup"
            className="hidden items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#09090b] shadow-xs backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-black/20 sm:inline-flex dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{isEn ? "Free 1-on-1 Setup QR" : "免费远程搭环境"}</span>
            <ArrowUpRight className="h-3 w-3 opacity-60" />
          </Link>

          <div className="inline-flex items-center rounded-full border border-black/[0.08] bg-white/90 p-1 shadow-xs backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-zinc-600 transition-colors hover:bg-black/[0.05] hover:text-[#09090b] cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Globe className="h-3 w-3" />
              {locale === "zh" ? "EN" : "中"}
            </button>
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label="Toggle theme"
              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-black/[0.05] hover:text-[#09090b] cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Fullscreen Canvas */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 items-center px-4 py-5 sm:px-8 sm:py-8">
        <div className="grid w-full gap-6 lg:grid-cols-12 lg:items-stretch lg:gap-8">
          {/* LEFT STAGE: Immersive Obsidian Kinetic Brand & Free Remote Setup Theater */}
          <motion.section
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerLeave={handleStagePointerLeave}
            initial={prefersReducedMotion ? false : { opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative order-2 flex min-w-0 flex-col justify-between overflow-hidden rounded-[28px] border border-black/15 bg-[#090a0f] p-5 text-white shadow-[0_36px_90px_-34px_rgba(9,9,11,0.55)] sm:rounded-[32px] sm:p-10 lg:order-1 lg:col-span-7 dark:border-white/10"
          >
            {/* Interactive Mouse Spotlight */}
            <motion.div
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{ background: spotlightBg }}
            />

            {/* Kinetic Ambient Light Beams */}
            <motion.div
              aria-hidden="true"
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      x: [0, 36, -18, 0],
                      y: [0, -24, 18, 0],
                      scale: [1, 1.12, 0.96, 1],
                    }
              }
              transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full blur-[110px]"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,255,255,0.14) 0%, rgba(217,119,87,0.10) 45%, transparent 72%)",
              }}
            />
            <motion.div
              aria-hidden="true"
              animate={
                prefersReducedMotion
                  ? undefined
                  : {
                      x: [0, -28, 22, 0],
                      y: [0, 26, -16, 0],
                    }
              }
              transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full blur-[115px]"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,255,255,0.09) 0%, rgba(16,163,127,0.08) 50%, transparent 72%)",
              }}
            />
            {/* Subtle dot texture */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.18]"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1px)",
                backgroundSize: "26px 26px",
              }}
            />
            {/* Top specular hairline */}
            <div
              className="pointer-events-none absolute inset-x-10 top-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)",
              }}
            />

            {/* Top Brand Identity Header */}
            <div className="relative space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* Rotating Luminous Halo Medallion around Portrait Logo */}
                  <div className="relative flex h-11 w-11 items-center justify-center">
                    <motion.span
                      animate={prefersReducedMotion ? undefined : { rotate: 360 }}
                      transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                      className="absolute -inset-[2px] rounded-full opacity-90"
                      style={{
                        background:
                          "conic-gradient(from 0deg, rgba(255,255,255,0.9), rgba(255,255,255,0.12), rgba(255,255,255,0.85), rgba(255,255,255,0.1))",
                      }}
                    />
                    <div className="relative h-10 w-10 overflow-hidden rounded-full border border-black/60 bg-zinc-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logoUrl || "/logo.jpg"}
                        alt={siteName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold tracking-tight text-white">
                      {siteName}
                    </p>
                    <p className="font-mono text-[10px] tracking-[0.2em] text-zinc-400 uppercase">
                      AI VIP · FREE REMOTE SETUP
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                  </span>
                  {isEn ? "Live Concierge Online" : "买会员免费 1v1 远程搭环境"}
                </span>
              </div>

              {/* Kinetic Headline with Animated Tool Cycling */}
              <div className="space-y-3 pt-1">
                <h1 className="text-2xl font-extrabold leading-[1.2] tracking-tight text-white sm:text-4xl">
                  {isEn ? (
                    <>
                      Buy Any AI Plan,
                      <br />
                      We Remotely Set Up{" "}
                      <span className="relative inline-flex sm:min-w-[210px] align-bottom">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={ROTATING_TOOLS[toolIdx]}
                            initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
                            transition={{ duration: 0.32 }}
                            className="inline-block border-b-2 border-white/80 pb-0.5 text-white"
                          >
                            {ROTATING_TOOLS[toolIdx]}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    </>
                  ) : (
                    <>
                      买任意 AI 会员，
                      <br />
                      <span className="text-zinc-300">免费远程帮你配好</span>{" "}
                      <span className="relative inline-flex sm:min-w-[230px] align-bottom">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={ROTATING_TOOLS[toolIdx]}
                            initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
                            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, y: -14, filter: "blur(6px)" }}
                            transition={{ duration: 0.32 }}
                            className="inline-block border-b-2 border-white/80 pb-0.5 text-white"
                          >
                            {ROTATING_TOOLS[toolIdx]}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    </>
                  )}
                </h1>
                <p className="max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  {isEn
                    ? "No terminal errors, proxy headaches, or config guesswork. After checkout, scan to connect—our engineer sets up and verifies everything live on your screen for $0."
                    : "不用自己啃文档、配节点或排查报错。下单后扫码加好友，工程师通过 ToDesk / 向日葵全程桌面可视，10 分钟免费帮你装好并实测可用。"}
                </p>
              </div>
            </div>

            {/* Centerpiece: 3D Tilting Interactive Live Remote-Setup Simulator Card */}
            <div className="relative my-7 [perspective:1100px]">
              <motion.div
                style={
                  prefersReducedMotion
                    ? undefined
                    : { rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" }
                }
                className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.045] p-5 backdrop-blur-2xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)]"
              >
                {/* Simulator Top Header */}
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <MonitorSmartphone className="h-4 w-4 text-white" />
                    <span className="text-xs font-semibold text-white">
                      {isEn ? "1-on-1 Remote Setup Live Flow" : "独家 1 对 1 远程装机实景演示"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      0 元附赠
                    </span>
                  </div>
                </div>

                {/* Animated Progress Rail */}
                <div className="mb-4 space-y-2">
                  {LIVE_SETUP_STAGES.map((stage, i) => {
                    const isActive = i === stageIdx;
                    const isDone = i < stageIdx;
                    return (
                      <button
                        key={stage.code}
                        type="button"
                        onClick={() => setStageIdx(i)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-300 cursor-pointer ${
                          isActive
                            ? "border-white/30 bg-white/[0.10] text-white"
                            : isDone
                              ? "border-white/[0.08] bg-white/[0.03] text-zinc-300"
                              : "border-white/[0.05] bg-black/20 text-zinc-500 hover:border-white/12"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold transition-colors ${
                              isActive
                                ? "bg-white text-[#09090b]"
                                : isDone
                                  ? "bg-white/20 text-white"
                                  : "bg-white/[0.06] text-zinc-500"
                            }`}
                          >
                            {isDone ? <Check className="h-3 w-3" /> : stage.code}
                          </span>
                          <span className="truncate text-xs font-medium">
                            {isEn ? stage.labelEn : stage.label}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 text-white">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                              进行中
                            </span>
                          ) : (
                            stage.meta
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Animated Mini Terminal Output */}
                <div className="rounded-xl border border-white/10 bg-black/55 px-3.5 py-3 font-mono text-[11px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentStage.code}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-1"
                    >
                      <div className="flex items-center gap-2 text-zinc-400">
                        <Terminal className="h-3 w-3 shrink-0 text-zinc-500" />
                        <span className="truncate">{currentStage.cmd}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-white">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-zinc-200" />
                        <span className="truncate">{currentStage.out}</span>
                        <motion.span
                          animate={{ opacity: [1, 0, 1] }}
                          transition={{ duration: 0.9, repeat: Infinity }}
                          className="inline-block h-3.5 w-1.5 bg-white/80"
                        />
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>

            {/* Bottom Monochrome Stats & Assurance Strip */}
            <div className="relative grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
              <div>
                <p className="font-mono text-xl font-bold tracking-tight text-white sm:text-2xl">
                  ¥0
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  {isEn ? "Free remote setup" : "购会员免费远程配环境"}
                </p>
              </div>
              <div className="border-l border-white/10 pl-4">
                <p className="font-mono text-xl font-bold tracking-tight text-white sm:text-2xl">
                  0.8s
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  {isEn ? "Auto instant delivery" : "卡密与额度自动秒发"}
                </p>
              </div>
              <div className="border-l border-white/10 pl-4">
                <p className="font-mono text-xl font-bold tracking-tight text-white sm:text-2xl">
                  10%+
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  {isEn ? "Affiliate commission" : "注册自动开通推广返佣"}
                </p>
              </div>
            </div>
          </motion.section>

          {/* RIGHT STAGE: Unified Animated Login / Register / Reset Porcelain Card */}
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="order-1 flex min-w-0 items-center justify-center lg:order-2 lg:col-span-5"
          >
            <div className="relative w-full max-w-[460px] overflow-hidden rounded-[26px] border border-black/[0.08] bg-white/95 p-5 shadow-[0_30px_80px_-34px_rgba(9,9,11,0.2),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl sm:rounded-[30px] sm:p-9 dark:border-white/10 dark:bg-[#10121a]/95 dark:shadow-[0_32px_80px_-30px_rgba(0,0,0,0.75)]">
              {/* Top Mode Segmented Switcher (Login <-> Register in ONE page) */}
              {mode !== "reset" ? (
                <div className="mb-7 grid grid-cols-2 rounded-2xl border border-black/[0.06] bg-[#f3f1ec] p-1.5 dark:border-white/[0.08] dark:bg-white/[0.05]">
                  {(
                    [
                      { id: "login", label: isEn ? "Sign In" : "账号登录" },
                      { id: "register", label: isEn ? "Create Account" : "免费注册" },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchMode(tab.id)}
                        className={`relative z-10 flex h-10 items-center justify-center rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "text-white dark:text-[#09090b]"
                            : "text-zinc-500 hover:text-[#09090b] dark:text-zinc-400 dark:hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="unifiedAuthTabPill"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 -z-10 rounded-xl bg-[#09090b] shadow-[0_8px_20px_-8px_rgba(9,9,11,0.5)] dark:bg-white"
                          />
                        )}
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mb-6">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition-colors hover:text-[#09090b] cursor-pointer dark:text-zinc-400 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {isEn ? "Back to Sign In" : "返回账号登录"}
                  </button>
                </div>
              )}

              {/* Animated Form Container */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10, filter: "blur(4px)" }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* Heading & Dynamic Context Copy */}
                  {mode === "register" && agentInviteMentor && (
                    <div className="mb-4 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs font-semibold text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                      {isEn
                        ? `Invited to join ${agentInviteMentor}'s agent team`
                        : `您正受邀加入「${agentInviteMentor}」超级代理团队 · 注册后自动开通子代理工作台`}
                    </div>
                  )}
                  <div className="mb-6 space-y-1.5">
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#09090b] dark:text-white">
                      {mode === "login"
                        ? isEn
                          ? "Welcome Back"
                          : "欢迎回来"
                        : mode === "register"
                          ? isEn
                            ? "Join Tongtong Super Shop"
                            : "开启你的 AI 会员之旅"
                          : isEn
                            ? "Reset Password"
                            : "安全重置登录密码"}
                    </h2>
                    <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {mode === "login"
                        ? isEn
                          ? "Manage your AI plans, live shared seats, remote setup perks & affiliate earnings."
                          : "登录后一键查看卡密订单、共享座位实时密码、预约免费远程装机与提现返佣。"
                        : mode === "register"
                          ? isEn
                            ? "Unlock free 1-on-1 remote setup with every AI plan + instant 10% affiliate link."
                            : "注册即享购会员免费 1 对 1 远程搭环境，并自动开通 10% 推广返佣账户。"
                          : isEn
                            ? "Enter your registered email to receive a 6-digit reset verification code."
                            : "输入注册邮箱获取 6 位安全验证码，快速找回账号。"}
                    </p>
                  </div>

                  {/* Form */}
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email Field */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {isEn ? "Email Address" : "电子邮箱"}
                      </label>
                      <div className="group relative flex items-center">
                        <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-4 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40 dark:focus:bg-white/[0.07] dark:focus:ring-white/[0.08]"
                        />
                      </div>
                    </div>

                    {/* Nickname Field (Register Only) */}
                    {mode === "register" && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {isEn ? "Nickname (Optional)" : "昵称（选填）"}
                        </label>
                        <div className="group relative flex items-center">
                          <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                          <input
                            type="text"
                            autoComplete="nickname"
                            placeholder={isEn ? "How should we call you?" : "例如：AI 开发者 / 瞳瞳 VIP"}
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                            className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-4 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40 dark:focus:bg-white/[0.07] dark:focus:ring-white/[0.08]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Email Code Field (Register & Reset) */}
                    {(mode === "register" || mode === "reset") && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {isEn ? "Email Verification Code" : "邮箱验证码"}
                        </label>
                        <div className="flex gap-2">
                          <div className="group relative flex min-w-0 flex-1 items-center">
                            <KeyRound className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                            <input
                              type="text"
                              required
                              placeholder={isEn ? "6-digit code" : "6 位数字验证码"}
                              value={code}
                              onChange={(e) => setCode(e.target.value)}
                              className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-3 font-mono text-sm tracking-widest text-[#09090b] placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40 dark:focus:bg-white/[0.07]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleSendCode}
                            disabled={countdown > 0 || sendingCode}
                            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-black/[0.12] bg-white px-4 text-xs font-semibold text-[#09090b] transition-all hover:border-[#09090b] hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10"
                          >
                            {sendingCode ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : countdown > 0 ? (
                              <span className="font-mono">{countdown}s</span>
                            ) : isEn ? (
                              "Send Code"
                            ) : (
                              "发送验证码"
                            )}
                          </button>
                        </div>
                        {devCodeHint && (
                          <p className="rounded-lg border border-black/[0.08] bg-[#f4f2ec] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#09090b] dark:border-white/12 dark:bg-white/10 dark:text-zinc-100">
                            {devCodeHint}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Password Field */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {mode === "reset"
                            ? isEn
                              ? "New Password"
                              : "设置新密码"
                            : isEn
                              ? "Password"
                              : "登录密码"}
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => switchMode("reset")}
                            className="text-[11px] font-medium text-zinc-500 transition-colors hover:text-[#09090b] cursor-pointer dark:text-zinc-400 dark:hover:text-white"
                          >
                            {isEn ? "Forgot password?" : "忘记密码？"}
                          </button>
                        )}
                      </div>
                      <div className="group relative flex items-center">
                        <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400 transition-colors group-focus-within:text-[#09090b] dark:group-focus-within:text-white" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={mode === "login" ? 1 : 6}
                          autoComplete={
                            mode === "login" ? "current-password" : "new-password"
                          }
                          placeholder={
                            mode === "login"
                              ? isEn
                                ? "Enter your password"
                                : "请输入登录密码"
                              : isEn
                                ? "At least 6 characters"
                                : "至少 6 位字母或数字组合"
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-11 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] pl-10 pr-11 text-sm text-[#09090b] placeholder:text-zinc-400 outline-none transition-all focus:border-[#09090b] focus:bg-white focus:ring-4 focus:ring-black/[0.06] dark:border-white/12 dark:bg-white/[0.04] dark:text-white dark:focus:border-white/40 dark:focus:bg-white/[0.07] dark:focus:ring-white/[0.08]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-black/5 hover:text-[#09090b] cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      {/* Subtle Password Strength Meter for Register/Reset */}
                      {mode !== "login" && password.length > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          <div className="grid flex-1 grid-cols-3 gap-1.5">
                            {[1, 2, 3].map((bar) => (
                              <span
                                key={bar}
                                className={`h-1 rounded-full transition-all duration-300 ${
                                  pwdStrength.level >= bar
                                    ? pwdStrength.color
                                    : "bg-black/[0.07] dark:bg-white/10"
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            {pwdStrength.label}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Animated Error / Success Feedback */}
                    <AnimatePresence>
                      {error && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="rounded-xl border border-red-500/20 bg-red-500/[0.07] px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
                        >
                          {error}
                        </motion.div>
                      )}
                      {successMsg && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                        >
                          {successMsg}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Sculpted Pure-Black Submit Pill (with Double-Arrow Glide Badge) */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-shimmer group relative mt-2 flex h-12 w-full items-center justify-between rounded-full bg-[#09090b] pl-6 pr-2 text-sm font-semibold text-white shadow-[0_18px_36px_-14px_rgba(9,9,11,0.48)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#18181b] hover:shadow-[0_22px_42px_-14px_rgba(9,9,11,0.62)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer dark:bg-white dark:text-[#09090b] dark:shadow-[0_18px_36px_-14px_rgba(255,255,255,0.22)] dark:hover:bg-zinc-100"
                    >
                      <span className="flex items-center gap-2">
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {loading
                          ? isEn
                            ? "Processing..."
                            : "正在安全验证..."
                          : mode === "login"
                            ? isEn
                              ? "Sign In"
                              : "立即登录"
                            : mode === "register"
                              ? isEn
                                ? "Create Free Account"
                                : "立即注册并开启"
                              : isEn
                                ? "Confirm Password Reset"
                                : "确认重置密码"}
                      </span>
                      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white text-[#09090b] dark:bg-[#09090b] dark:text-white">
                        <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-6" />
                        <ArrowRight className="absolute h-4 w-4 -translate-x-6 transition-transform duration-300 group-hover:translate-x-0" />
                      </span>
                    </button>
                  </form>
                </motion.div>
              </AnimatePresence>

              {/* Bottom Signature Perk Card: Free Remote Environment Setup */}
              <div className="mt-6 space-y-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
                <Link
                  href="/remote-setup"
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-[#f8f7f3] px-3.5 py-3 transition-all hover:border-black/20 hover:bg-[#f2f0e8] dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:border-white/20 dark:hover:bg-white/[0.06]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#09090b] text-white dark:bg-white dark:text-[#09090b]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#09090b] dark:text-white">
                        {isEn
                          ? "Free 1-on-1 Remote Setup Included"
                          : "购会员免费送 1v1 远程搭环境"}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {isEn
                          ? "Zero config headaches · Scan QR after checkout"
                          : "不会装 Claude / Codex？扫码由工程师装好测通"}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#09090b] dark:group-hover:text-white" />
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#09090b] dark:text-zinc-300" />
                    {isEn ? "Encrypted session · Guest checkout supported" : "端到端加密 · 也支持免登录极速购买"}
                  </span>
                  <Link
                    href="/query"
                    className="font-semibold text-[#09090b] underline-offset-4 hover:underline dark:text-zinc-200"
                  >
                    {isEn ? "Lookup Order" : "免登录查单"}
                  </Link>
                </div>
              </div>
            </div>
          </motion.section>
        </div>
      </div>

      {verifyModalOpen && (
        <HumanVerifyModal
          isEn={isEn}
          useTurnstile={turnstileEnabled && Boolean(turnstileSiteKey)}
          turnstileSiteKey={turnstileSiteKey}
          externalError={verifyError}
          submitting={sendingCode}
          onClose={() => {
            setVerifyModalOpen(false);
            setVerifyError("");
          }}
          onVerify={submitSendCode}
        />
      )}
    </div>
  );
}
