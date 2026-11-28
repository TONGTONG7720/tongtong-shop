"use client";

import * as React from "react";
import { Check, ChevronsRight, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { SliderCaptchaChallenge, SliderCaptchaSolution } from "@/server/captcha";

export type HumanVerifyPayload =
  | { type: "slider"; captcha: SliderCaptchaSolution }
  | { type: "turnstile"; turnstileToken: string };

interface HumanVerifyModalProps {
  isEn?: boolean;
  useTurnstile?: boolean;
  turnstileSiteKey?: string;
  externalError?: string;
  submitting?: boolean;
  onClose: () => void;
  onVerify: (payload: HumanVerifyPayload) => Promise<boolean>;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          language?: string;
          callback?: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const KNOB_SIZE_PX = 44;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function HumanVerifyModal({
  isEn = false,
  useTurnstile = false,
  turnstileSiteKey = "",
  externalError = "",
  submitting = false,
  onClose,
  onVerify,
}: HumanVerifyModalProps) {
  const showTurnstile = useTurnstile && Boolean(turnstileSiteKey);

  const [challenge, setChallenge] = React.useState<SliderCaptchaChallenge | null>(null);
  const [loadError, setLoadError] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "dragging" | "verifying" | "passed" | "failed">("idle");
  const [offsetX, setOffsetX] = React.useState(0);
  const [trackWidth, setTrackWidth] = React.useState(300);

  const trackRef = React.useRef<HTMLDivElement>(null);
  const turnstileRef = React.useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = React.useRef<string | null>(null);
  const dragStartClientXRef = React.useRef(0);
  const dragStartOffsetRef = React.useRef(0);
  const dragStartTimeRef = React.useRef(0);
  const isDraggingRef = React.useRef(false);
  const trailRef = React.useRef<number[]>([]);
  const mountedRef = React.useRef(true);
  const onVerifyRef = React.useRef(onVerify);
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onVerifyRef.current = onVerify;
    onCloseRef.current = onClose;
  }, [onVerify, onClose]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  React.useEffect(() => {
    const updateWidth = () => {
      if (trackRef.current) {
        setTrackWidth(trackRef.current.clientWidth || 300);
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting]);

  const fetchNewChallenge = React.useCallback(async () => {
    const res = await fetch("/api/auth/captcha", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || (isEn ? "Failed to load verification" : "验证码加载失败"));
    }
    return data as SliderCaptchaChallenge;
  }, [isEn]);

  const handleRefresh = React.useCallback(async () => {
    if (status === "verifying" || status === "passed" || submitting) return;
    if (showTurnstile) {
      if (window.turnstile && turnstileWidgetIdRef.current) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      }
      return;
    }

    setChallenge(null);
    setLoadError("");
    setStatus("idle");
    setOffsetX(0);
    trailRef.current = [];

    try {
      const next = await fetchNewChallenge();
      if (!mountedRef.current) return;
      setChallenge(next);
      if (trackRef.current) {
        setTrackWidth(trackRef.current.clientWidth || 300);
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setLoadError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to load verification"
            : "人机验证加载失败"
      );
    }
  }, [fetchNewChallenge, isEn, showTurnstile, status, submitting]);

  // 初次加载滑动验证码
  React.useEffect(() => {
    if (showTurnstile) return;
    let active = true;
    fetchNewChallenge()
      .then((data) => {
        if (!active || !mountedRef.current) return;
        setChallenge(data);
        setLoadError("");
        if (trackRef.current) {
          setTrackWidth(trackRef.current.clientWidth || 300);
        }
      })
      .catch((err) => {
        if (!active || !mountedRef.current) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to load verification"
              : "人机验证加载失败"
        );
      });
    return () => {
      active = false;
    };
  }, [fetchNewChallenge, isEn, showTurnstile]);

  // Cloudflare Turnstile 模式按需注入脚本并渲染
  React.useEffect(() => {
    if (!showTurnstile) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore cleanup failure
        }
        turnstileWidgetIdRef.current = null;
      }

      turnstileWidgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey,
        theme: "light",
        language: isEn ? "en" : "zh-cn",
        callback: async (token: string) => {
          if (cancelled || !mountedRef.current) return;
          setStatus("verifying");
          const ok = await onVerifyRef.current({ type: "turnstile", turnstileToken: token });
          if (!mountedRef.current) return;
          if (ok) {
            setStatus("passed");
            window.setTimeout(() => {
              if (mountedRef.current) onCloseRef.current();
            }, 380);
          } else {
            setStatus("failed");
            if (window.turnstile && turnstileWidgetIdRef.current) {
              window.turnstile.reset(turnstileWidgetIdRef.current);
            }
          }
        },
        "error-callback": () => {
          if (mountedRef.current) {
            setLoadError(isEn ? "Turnstile failed to load." : "Turnstile 验证组件加载失败");
          }
        },
        "expired-callback": () => {
          if (mountedRef.current) {
            setStatus("idle");
          }
        },
      });
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-turnstile-api="true"]'
    );
    if (window.turnstile) {
      renderWidget();
    } else if (existingScript) {
      existingScript.addEventListener("load", renderWidget, { once: true });
    } else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstileApi = "true";
      script.addEventListener("load", renderWidget, { once: true });
      script.addEventListener(
        "error",
        () => {
          if (mountedRef.current) {
            setLoadError(
              isEn
                ? "Unable to load Cloudflare Turnstile script."
                : "无法加载 Turnstile 脚本，请检查网络或切换内置滑块验证"
            );
          }
        },
        { once: true }
      );
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (window.turnstile && turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [isEn, showTurnstile, turnstileSiteKey]);

  const maxLogicalOffsetX = challenge ? challenge.width - challenge.pieceWidth : 242;
  const maxKnobTravelPx = Math.max(trackWidth - KNOB_SIZE_PX, 1);
  const progress = maxLogicalOffsetX > 0 ? clamp(offsetX / maxLogicalOffsetX, 0, 1) : 0;
  const knobLeftPx = progress * maxKnobTravelPx;

  const isBusy = status === "verifying" || status === "passed" || submitting;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!challenge || isBusy) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const width = trackRef.current?.clientWidth || trackWidth || 300;
    setTrackWidth(width);

    dragStartClientXRef.current = e.clientX;
    dragStartOffsetRef.current = 0;
    dragStartTimeRef.current = performance.now();
    isDraggingRef.current = true;
    trailRef.current = [0];
    setOffsetX(0);
    setStatus("dragging");
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current || !challenge) return;
    const width = trackRef.current?.clientWidth || trackWidth || 300;
    const maxTravel = Math.max(width - KNOB_SIZE_PX, 1);
    const deltaPx = e.clientX - dragStartClientXRef.current;
    const clampedPx = clamp(deltaPx, 0, maxTravel);
    const nextOffset = Number(((clampedPx / maxTravel) * maxLogicalOffsetX).toFixed(1));

    setOffsetX(nextOffset);
    const trail = trailRef.current;
    const last = trail[trail.length - 1] ?? 0;
    if (trail.length < 180 && Math.abs(nextOffset - last) >= 0.8) {
      trail.push(nextOffset);
    }
  }

  async function finishDrag(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current || !challenge) return;
    isDraggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const width = trackRef.current?.clientWidth || trackWidth || 300;
    const maxTravel = Math.max(width - KNOB_SIZE_PX, 1);
    const deltaPx = e.clientX - dragStartClientXRef.current;
    const clampedPx = clamp(deltaPx, 0, maxTravel);
    const finalOffset = Number(((clampedPx / maxTravel) * maxLogicalOffsetX).toFixed(1));
    const durationMs = Math.max(1, Math.round(performance.now() - dragStartTimeRef.current));

    if (finalOffset < 10) {
      setOffsetX(0);
      setStatus("idle");
      trailRef.current = [];
      return;
    }

    const trail = [...trailRef.current];
    if (trail[trail.length - 1] !== finalOffset) {
      trail.push(finalOffset);
    }

    setOffsetX(finalOffset);
    setStatus("verifying");

    const ok = await onVerifyRef.current({
      type: "slider",
      captcha: {
        id: challenge.id,
        offsetX: finalOffset,
        durationMs,
        trail,
      },
    });

    if (!mountedRef.current) return;

    if (ok) {
      setStatus("passed");
      window.setTimeout(() => {
        if (mountedRef.current) onCloseRef.current();
      }, 380);
    } else {
      setStatus("failed");
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setChallenge(null);
        setOffsetX(0);
        setStatus("idle");
        trailRef.current = [];
        fetchNewChallenge()
          .then((next) => {
            if (!mountedRef.current) return;
            setChallenge(next);
            setLoadError("");
          })
          .catch(() => {
            if (mountedRef.current) {
              setLoadError(isEn ? "Failed to refresh captcha" : "人机验证刷新失败，请点击重试");
            }
          });
      }, 650);
    }
  }

  const sliderLoading = !showTurnstile && !challenge && !loadError;

  const trackLabel = (() => {
    if (status === "passed") return isEn ? "Verified, sending code..." : "验证通过，正在发送验证码…";
    if (status === "verifying") return isEn ? "Verifying..." : "正在校验…";
    if (status === "failed") return isEn ? "Not aligned, try again" : "拼图未对齐，请重试";
    if (status === "dragging") return "";
    return isEn ? "Slide right to complete puzzle" : "向右拖动滑块完成拼图";
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="human-verify-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[380px] rounded-2xl border border-[#e5e5e5] bg-white p-4 shadow-2xl sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 id="human-verify-title" className="text-[15px] font-semibold text-[#111827]">
                {isEn ? "Security Verification" : "安全人机验证"}
              </h3>
              <p className="text-[11px] text-[#6b7280]">
                {showTurnstile
                  ? isEn
                    ? "Complete verification before requesting email code"
                    : "完成人机校验后将立即发送邮箱验证码"
                  : isEn
                    ? "Drag the puzzle piece to fit the notch"
                    : "拖动下方滑块，使拼图与缺口完全重合"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label={isEn ? "Close" : "关闭"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b7280] transition hover:bg-slate-100 hover:text-[#111827] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showTurnstile ? (
          <div className="space-y-3">
            <div
              ref={turnstileRef}
              className="flex min-h-[70px] items-center justify-center rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-2"
            />
            {(externalError || loadError) && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-600">
                {externalError || loadError}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* 拼图画布区 */}
            <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-[#e5e7eb] bg-slate-900 select-none">
              {sliderLoading && (
                <div className="flex h-full w-full items-center justify-center text-xs text-slate-300">
                  {isEn ? "Loading puzzle..." : "正在生成拼图…"}
                </div>
              )}

              {loadError && (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
                  <p className="text-xs text-rose-300">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void handleRefresh()}
                    className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                  >
                    {isEn ? "Retry" : "点击重试"}
                  </button>
                </div>
              )}

              {challenge && !loadError && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={challenge.bgImage}
                    alt="captcha background"
                    draggable={false}
                    className="pointer-events-none block h-full w-full select-none object-cover"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={challenge.pieceImage}
                    alt="captcha puzzle piece"
                    draggable={false}
                    style={{
                      left: `${(offsetX / challenge.width) * 100}%`,
                      width: `${(challenge.pieceWidth / challenge.width) * 100}%`,
                    }}
                    className="pointer-events-none absolute top-0 h-full select-none"
                  />
                </>
              )}

              {/* 右上角刷新按钮 */}
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={isBusy}
                title={isEn ? "Refresh puzzle" : "换一张拼图"}
                aria-label={isEn ? "Refresh puzzle" : "换一张拼图"}
                className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/45 text-white/90 backdrop-blur-sm transition hover:bg-black/65 disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${sliderLoading ? "animate-spin" : ""}`} />
              </button>
            </div>

            {/* 滑动轨道 */}
            <div
              ref={trackRef}
              className={`relative h-11 w-full overflow-hidden rounded-xl border select-none touch-none transition-colors ${
                status === "passed"
                  ? "border-emerald-300 bg-emerald-50"
                  : status === "failed"
                    ? "border-rose-300 bg-rose-50"
                    : "border-[#e5e7eb] bg-[#f3f4f6]"
              }`}
            >
              {/* 已滑过区域填充 */}
              <div
                style={{
                  width: `${knobLeftPx + KNOB_SIZE_PX / 2}px`,
                }}
                className={`pointer-events-none absolute inset-y-0 left-0 transition-colors ${
                  status === "passed"
                    ? "bg-emerald-500/20"
                    : status === "failed"
                      ? "bg-rose-500/20"
                      : "bg-emerald-500/15"
                }`}
              />

              {/* 居中引导文案 */}
              <div
                className={`pointer-events-none absolute inset-0 flex items-center justify-center px-12 text-xs font-medium ${
                  status === "passed"
                    ? "text-emerald-700"
                    : status === "failed"
                      ? "text-rose-600"
                      : "text-[#6b7280]"
                }`}
              >
                {trackLabel}
              </div>

              {/* 滑块手柄 */}
              <div
                role="slider"
                tabIndex={0}
                aria-label={isEn ? "Puzzle slider" : "滑动拼图滑块"}
                aria-valuemin={0}
                aria-valuemax={maxLogicalOffsetX}
                aria-valuenow={Math.round(offsetX)}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                style={{
                  transform: `translate3d(${knobLeftPx}px, 0, 0)`,
                  width: `${KNOB_SIZE_PX}px`,
                }}
                className={`absolute top-0 left-0 flex h-full cursor-grab items-center justify-center rounded-xl border shadow-sm active:cursor-grabbing touch-none ${
                  status === "passed"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : status === "failed"
                      ? "border-rose-600 bg-rose-600 text-white"
                      : status === "dragging"
                        ? "border-[#111827] bg-[#111827] text-white"
                        : "border-[#d1d5db] bg-white text-[#111827] hover:border-[#9ca3af]"
                }`}
              >
                {status === "passed" ? (
                  <Check className="h-4.5 w-4.5" />
                ) : (
                  <ChevronsRight className="h-4.5 w-4.5" />
                )}
              </div>
            </div>

            {externalError && status !== "passed" && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-600">
                {externalError}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
