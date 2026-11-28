import { redis } from "@/lib/redis";
import { getSetting } from "@/server/settings";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetIn: number;
}

const MAX_MEMORY_KEYS = 10_000;
const memoryStore = new Map<string, { count: number; expiresAt: number }>();

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  if (memoryStore.size >= MAX_MEMORY_KEYS) {
    for (const [k, entry] of memoryStore.entries()) {
      if (entry.expiresAt <= now) {
        memoryStore.delete(k);
      }
    }
    while (memoryStore.size >= MAX_MEMORY_KEYS) {
      const oldestKey = memoryStore.keys().next().value;
      if (!oldestKey) break;
      memoryStore.delete(oldestKey);
    }
  }

  const existing = memoryStore.get(key);
  if (!existing || existing.expiresAt <= now) {
    memoryStore.set(key, {
      count: 1,
      expiresAt: now + windowSeconds * 1000,
    });
    return {
      allowed: 1 <= limit,
      remaining: Math.max(0, limit - 1),
      resetIn: windowSeconds,
    };
  }

  existing.count += 1;
  const resetIn = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetIn,
  };
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  if (process.env.DISABLE_RATE_LIMIT === "1") {
    return { allowed: true, remaining: limit, resetIn: windowSeconds };
  }
  const redisKey = `ai_shop:rl:${key}`;
  try {
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.expire(redisKey, windowSeconds);
    }
    const ttl = await redis.ttl(redisKey);
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetIn: ttl > 0 ? ttl : windowSeconds,
    };
  } catch {
    // Redis 不可用时降级为本地内存固定窗口限流，防止限流失效
    return checkMemoryRateLimit(redisKey, limit, windowSeconds);
  }
}

export async function verifyTurnstile(token: string | undefined | null, ip?: string): Promise<boolean> {
  const security = await getSetting("security");
  if (!security.turnstileEnabled || !security.turnstileSecretKey) {
    return true;
  }
  if (!token) {
    return false;
  }
  try {
    const body = new URLSearchParams({
      secret: security.turnstileSecretKey,
      response: token,
    });
    if (ip) body.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
