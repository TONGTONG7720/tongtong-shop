import crypto from "crypto";
import { redis } from "@/lib/redis";

export const CAPTCHA_CANVAS_WIDTH = 300;
export const CAPTCHA_CANVAS_HEIGHT = 150;
export const CAPTCHA_PIECE_BOX_WIDTH = 58;
export const CAPTCHA_PIECE_SIZE = 44;
export const CAPTCHA_TTL_SECONDS = 180;
export const CAPTCHA_TOLERANCE_PX = 7;
export const CAPTCHA_MIN_DURATION_MS = 160;
export const CAPTCHA_MAX_DURATION_MS = 60_000;
export const CAPTCHA_MIN_TRAIL_POINTS = 4;

const PIECE_PAD_X = 2;
const TAB_SIZE = 10;

interface StoredChallenge {
  targetX: number;
  targetY: number;
  createdAt: number;
}

export interface SliderCaptchaChallenge {
  id: string;
  bgImage: string;
  pieceImage: string;
  width: number;
  height: number;
  pieceWidth: number;
  pieceHeight: number;
  targetY: number;
  expiresIn: number;
}

export interface SliderCaptchaSolution {
  id: string;
  offsetX: number;
  durationMs: number;
  trail?: number[];
}

const memoryChallenges = new Map<string, StoredChallenge>();

interface PaletteTheme {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accent1: string;
  accent2: string;
  accent3: string;
  gridColor: string;
}

const THEMES: PaletteTheme[] = [
  {
    bgStart: "#0b2e26",
    bgMid: "#0f4c3a",
    bgEnd: "#136f54",
    accent1: "#34d399",
    accent2: "#2dd4bf",
    accent3: "#a7f3d0",
    gridColor: "rgba(255,255,255,0.08)",
  },
  {
    bgStart: "#171c3a",
    bgMid: "#242c64",
    bgEnd: "#31418c",
    accent1: "#60a5fa",
    accent2: "#818cf8",
    accent3: "#c4b5fd",
    gridColor: "rgba(255,255,255,0.08)",
  },
  {
    bgStart: "#1c2833",
    bgMid: "#263c4d",
    bgEnd: "#2e596e",
    accent1: "#38bdf8",
    accent2: "#22d3ee",
    accent3: "#bae6fd",
    gridColor: "rgba(255,255,255,0.08)",
  },
  {
    bgStart: "#2c1d2e",
    bgMid: "#472947",
    bgEnd: "#683b5d",
    accent1: "#f472b6",
    accent2: "#fb923c",
    accent3: "#fde68a",
    gridColor: "rgba(255,255,255,0.08)",
  },
];

function redisKey(id: string): string {
  return `captcha:slider:${id}`;
}

function pruneExpiredMemoryChallenges(now: number): void {
  const ttlMs = CAPTCHA_TTL_SECONDS * 1000;
  for (const [key, item] of memoryChallenges.entries()) {
    if (now - item.createdAt > ttlMs) {
      memoryChallenges.delete(key);
    }
  }
}

/**
 * 构建拼图路径：左上角为 (x, y)，主体宽 44、高 44，上方与右侧各有 10px 半圆形凸起，
 * 左侧和底部保持平直，保证整体外接矩形严格落在 [x, x+54] x [y-10, y+44]。
 */
function buildPuzzlePath(x: number, y: number): string {
  const s = CAPTCHA_PIECE_SIZE;
  const r = TAB_SIZE;
  const midX = x + s / 2;
  const midY = y + s / 2;
  const neck = 8;

  return [
    `M ${x} ${y}`,
    `L ${midX - neck} ${y}`,
    `C ${midX - neck - 2} ${y - r}, ${midX + neck + 2} ${y - r}, ${midX + neck} ${y}`,
    `L ${x + s} ${y}`,
    `L ${x + s} ${midY - neck}`,
    `C ${x + s + r} ${midY - neck - 2}, ${x + s + r} ${midY + neck + 2}, ${x + s} ${midY + neck}`,
    `L ${x + s} ${y + s}`,
    `L ${x} ${y + s}`,
    `Z`,
  ].join(" ");
}

function buildArtworkLayers(seedBytes: Buffer, theme: PaletteTheme): string {
  const b = (idx: number) => seedBytes[idx % seedBytes.length] ?? 128;

  const waveY1 = 55 + (b(1) % 35);
  const waveY2 = 95 + (b(2) % 35);
  const c1x = 45 + (b(3) % 70);
  const c1y = 30 + (b(4) % 70);
  const c1r = 28 + (b(5) % 24);
  const c2x = 160 + (b(6) % 90);
  const c2y = 35 + (b(7) % 80);
  const c2r = 26 + (b(8) % 28);
  const c3x = 110 + (b(9) % 100);
  const c3y = 85 + (b(10) % 45);
  const hexX = 200 + (b(11) % 70);
  const hexY = 22 + (b(12) % 40);

  const dots = Array.from({ length: 14 }, (_, i) => {
    const dx = 14 + ((b(i * 2 + 13) * 19 + i * 21) % 272);
    const dy = 14 + ((b(i * 2 + 14) * 13 + i * 17) % 122);
    const dr = 1.5 + ((b(i + 5) % 4) * 0.6);
    const op = (0.18 + (b(i + 8) % 5) * 0.08).toFixed(2);
    return `<circle cx="${dx}" cy="${dy}" r="${dr}" fill="${theme.accent3}" fill-opacity="${op}" />`;
  }).join("");

  return `
    <rect width="${CAPTCHA_CANVAS_WIDTH}" height="${CAPTCHA_CANVAS_HEIGHT}" fill="url(#bgGrad)" />
    <g stroke="${theme.gridColor}" stroke-width="1">
      <line x1="0" y1="30" x2="${CAPTCHA_CANVAS_WIDTH}" y2="30" />
      <line x1="0" y1="60" x2="${CAPTCHA_CANVAS_WIDTH}" y2="60" />
      <line x1="0" y1="90" x2="${CAPTCHA_CANVAS_WIDTH}" y2="90" />
      <line x1="0" y1="120" x2="${CAPTCHA_CANVAS_WIDTH}" y2="120" />
      <line x1="50" y1="0" x2="50" y2="${CAPTCHA_CANVAS_HEIGHT}" />
      <line x1="100" y1="0" x2="100" y2="${CAPTCHA_CANVAS_HEIGHT}" />
      <line x1="150" y1="0" x2="150" y2="${CAPTCHA_CANVAS_HEIGHT}" />
      <line x1="200" y1="0" x2="200" y2="${CAPTCHA_CANVAS_HEIGHT}" />
      <line x1="250" y1="0" x2="250" y2="${CAPTCHA_CANVAS_HEIGHT}" />
    </g>
    <circle cx="${c1x}" cy="${c1y}" r="${c1r}" fill="${theme.accent1}" fill-opacity="0.26" />
    <circle cx="${c2x}" cy="${c2y}" r="${c2r}" fill="${theme.accent2}" fill-opacity="0.28" />
    <circle cx="${c3x}" cy="${c3y}" r="36" fill="${theme.accent3}" fill-opacity="0.16" />
    <path d="M 0 ${waveY1} Q 75 ${waveY1 - 28}, 150 ${waveY1} T ${CAPTCHA_CANVAS_WIDTH} ${waveY1 - 8} L ${CAPTCHA_CANVAS_WIDTH} ${CAPTCHA_CANVAS_HEIGHT} L 0 ${CAPTCHA_CANVAS_HEIGHT} Z" fill="${theme.accent1}" fill-opacity="0.16" />
    <path d="M 0 ${waveY2} Q 90 ${waveY2 + 22}, 180 ${waveY2 - 12} T ${CAPTCHA_CANVAS_WIDTH} ${waveY2 + 6}" fill="none" stroke="${theme.accent3}" stroke-width="2" stroke-opacity="0.35" />
    <polygon points="${hexX},${hexY} ${hexX + 24},${hexY + 12} ${hexX + 24},${hexY + 38} ${hexX},${hexY + 50} ${hexX - 24},${hexY + 38} ${hexX - 24},${hexY + 12}" fill="none" stroke="${theme.accent2}" stroke-width="1.8" stroke-opacity="0.45" />
    <line x1="-20" y1="${110 + (b(15) % 30)}" x2="${CAPTCHA_CANVAS_WIDTH + 20}" y2="${10 + (b(16) % 35)}" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.18" />
    ${dots}
  `;
}

function toSvgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

export async function createSliderCaptcha(): Promise<{
  challenge: SliderCaptchaChallenge;
  targetX: number;
}> {
  const id = crypto.randomBytes(16).toString("hex");
  const seed = crypto.randomBytes(24);
  const theme = THEMES[seed[0] % THEMES.length];

  // targetX 落在 [75, 220]，滑块容器宽 58、内部向右偏 2px，
  // 因此缺口左边缘 cutX = targetX + 2 落在 [77, 222]，右凸耳最大 222 + 54 = 276 <= 300。
  const targetX = 75 + crypto.randomInt(146);
  const cutX = targetX + PIECE_PAD_X;
  const targetY = 28 + crypto.randomInt(CAPTCHA_CANVAS_HEIGHT - 84);

  const defs = `
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${theme.bgStart}" />
        <stop offset="52%" stop-color="${theme.bgMid}" />
        <stop offset="100%" stop-color="${theme.bgEnd}" />
      </linearGradient>
      <filter id="pieceShadow" x="-15%" y="-10%" width="140%" height="130%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000000" flood-opacity="0.45" />
      </filter>
    </defs>
  `;

  const artwork = buildArtworkLayers(seed, theme);
  const bgCutPath = buildPuzzlePath(cutX, targetY);
  const pieceCutPath = buildPuzzlePath(PIECE_PAD_X, targetY);

  // 加一个极淡的干扰虚线轮廓（固定偏离真缺口），增加简单像素识别难度但完全不影响人眼辨认主缺口
  const decoyX = targetX > 150 ? Math.max(24, targetX - 58) : Math.min(220, targetX + 54);
  const decoyY = targetY > 62 ? targetY - 20 : targetY + 20;
  const decoyPath = buildPuzzlePath(decoyX, decoyY);

  const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_CANVAS_WIDTH}" height="${CAPTCHA_CANVAS_HEIGHT}" viewBox="0 0 ${CAPTCHA_CANVAS_WIDTH} ${CAPTCHA_CANVAS_HEIGHT}">
    ${defs}
    ${artwork}
    <path d="${decoyPath}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1" stroke-dasharray="3 3" />
    <path d="${bgCutPath}" fill="rgba(7, 11, 18, 0.58)" stroke="rgba(255, 255, 255, 0.55)" stroke-width="1.5" />
  </svg>`;

  const pieceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_PIECE_BOX_WIDTH}" height="${CAPTCHA_CANVAS_HEIGHT}" viewBox="0 0 ${CAPTCHA_PIECE_BOX_WIDTH} ${CAPTCHA_CANVAS_HEIGHT}">
    ${defs}
    <defs>
      <clipPath id="pieceClip">
        <path d="${pieceCutPath}" />
      </clipPath>
    </defs>
    <g filter="url(#pieceShadow)">
      <g clip-path="url(#pieceClip)">
        <g transform="translate(${-targetX}, 0)">
          ${artwork}
        </g>
      </g>
      <path d="${pieceCutPath}" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="1.8" />
    </g>
  </svg>`;

  const now = Date.now();
  const stored: StoredChallenge = {
    targetX,
    targetY,
    createdAt: now,
  };
  const serialized = JSON.stringify(stored);

  try {
    await redis.set(redisKey(id), serialized, "EX", CAPTCHA_TTL_SECONDS);
  } catch {
    pruneExpiredMemoryChallenges(now);
    memoryChallenges.set(id, stored);
  }

  return {
    targetX,
    challenge: {
      id,
      bgImage: toSvgDataUri(bgSvg),
      pieceImage: toSvgDataUri(pieceSvg),
      width: CAPTCHA_CANVAS_WIDTH,
      height: CAPTCHA_CANVAS_HEIGHT,
      pieceWidth: CAPTCHA_PIECE_BOX_WIDTH,
      pieceHeight: CAPTCHA_CANVAS_HEIGHT,
      targetY,
      expiresIn: CAPTCHA_TTL_SECONDS,
    },
  };
}

async function consumeChallenge(id: string): Promise<StoredChallenge | null> {
  const now = Date.now();
  let raw: string | null = null;

  try {
    const res = await redis.multi().get(redisKey(id)).del(redisKey(id)).exec();
    const first = res?.[0];
    if (first && !first[0] && typeof first[1] === "string") {
      raw = first[1];
    }
  } catch {
    raw = null;
  }

  if (raw) {
    try {
      return JSON.parse(raw) as StoredChallenge;
    } catch {
      return null;
    }
  }

  const mem = memoryChallenges.get(id);
  if (mem) {
    memoryChallenges.delete(id);
    return mem;
  }

  pruneExpiredMemoryChallenges(now);
  return null;
}

export async function verifySliderCaptcha(
  input: SliderCaptchaSolution | null | undefined
): Promise<{ ok: boolean; reason?: string }> {
  if (!input || typeof input.id !== "string" || !input.id.trim()) {
    return { ok: false, reason: "INVALID_INPUT" };
  }

  const id = input.id.trim();
  // 先消费 challenge（单次有效，防止同一 challengeId 被并发/重复枚举 offsetX）
  const stored = await consumeChallenge(id);
  if (!stored) {
    return { ok: false, reason: "EXPIRED_OR_USED" };
  }

  const now = Date.now();
  if (now - stored.createdAt > CAPTCHA_TTL_SECONDS * 1000) {
    return { ok: false, reason: "EXPIRED" };
  }

  if (
    typeof input.offsetX !== "number" ||
    !Number.isFinite(input.offsetX) ||
    input.offsetX < 0 ||
    input.offsetX > CAPTCHA_CANVAS_WIDTH
  ) {
    return { ok: false, reason: "INVALID_OFFSET" };
  }

  if (
    typeof input.durationMs !== "number" ||
    !Number.isFinite(input.durationMs) ||
    input.durationMs < CAPTCHA_MIN_DURATION_MS ||
    input.durationMs > CAPTCHA_MAX_DURATION_MS
  ) {
    return { ok: false, reason: "SUSPICIOUS_TIMING" };
  }

  if (!Array.isArray(input.trail) || input.trail.length < CAPTCHA_MIN_TRAIL_POINTS) {
    return { ok: false, reason: "INVALID_TRAIL" };
  }

  const validTrail = input.trail.every(
    (p) => typeof p === "number" && Number.isFinite(p) && p >= 0 && p <= CAPTCHA_CANVAS_WIDTH
  );
  if (!validTrail) {
    return { ok: false, reason: "INVALID_TRAIL" };
  }

  const lastPoint = input.trail[input.trail.length - 1];
  if (Math.abs(lastPoint - input.offsetX) > 12) {
    return { ok: false, reason: "TRAIL_MISMATCH" };
  }

  const minTrail = Math.min(...input.trail);
  const maxTrail = Math.max(...input.trail);
  if (maxTrail - minTrail < 10) {
    return { ok: false, reason: "STATIC_TRAIL" };
  }

  if (Math.abs(input.offsetX - stored.targetX) > CAPTCHA_TOLERANCE_PX) {
    return { ok: false, reason: "MISALIGNED" };
  }

  return { ok: true };
}
