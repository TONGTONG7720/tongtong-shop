import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma, type Role, type User } from "@/lib/prisma";
import { checkRateLimit } from "@/server/ratelimit";
import { sendMail } from "@/server/notify";
import { getSetting } from "@/server/settings";

export const SESSION_COOKIE_NAME = "ai_shop_session";
export const ORDER_ACCESS_COOKIE_PREFIX = "ai_shop_order_";
export const AFF_COOKIE_NAME = "ai_shop_aff";
export const AGENT_INVITE_COOKIE_NAME = "ai_shop_agent_invite";
export const DUMMY_BCRYPT_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export class AuthError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 401, code = "UNAUTHORIZED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateAffCode(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

export function signOrderAccessToken(orderNo: string): string {
  const secret = process.env.SESSION_SECRET ?? "dev-fallback-secret";
  return crypto.createHmac("sha256", secret).update(`order:${orderNo}`).digest("hex");
}

export function verifyOrderAccessToken(orderNo: string, token: string | undefined): boolean {
  if (!token) return false;
  const expected = signOrderAccessToken(orderNo);
  if (token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { tokenHash, userId, expiresAt },
  });

  try {
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
  } catch {
    // Called outside request context (e.g. unit tests)
  }

  return { token, expiresAt };
}

export async function destroySession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
      cookieStore.delete(SESSION_COOKIE_NAME);
    }
  } catch {
    // Ignore outside request context
  }
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) {
      return null;
    }
    if (session.user.status !== "ACTIVE") {
      return null;
    }
    return session.user;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("请先登录", 401, "UNAUTHORIZED");
  }
  return user;
}

export function assertHasRole(user: Pick<User, "role" | "status">, minRole: "STAFF" | "ADMIN"): void {
  if (user.status !== "ACTIVE") {
    throw new AuthError("账号已被禁用", 403, "BANNED");
  }
  if (minRole === "ADMIN" && user.role !== "ADMIN") {
    throw new AuthError("需要超级管理员权限", 403, "FORBIDDEN");
  }
  if (minRole === "STAFF" && user.role !== "STAFF" && user.role !== "ADMIN") {
    throw new AuthError("需要客服或管理员权限", 403, "FORBIDDEN");
  }
}

export async function requireRole(minRole: "STAFF" | "ADMIN"): Promise<User> {
  const user = await requireUser();
  assertHasRole(user, minRole);
  return user;
}

export function canRoleAccess(role: Role, required: "STAFF" | "ADMIN"): boolean {
  if (required === "ADMIN") return role === "ADMIN";
  return role === "STAFF" || role === "ADMIN";
}

export function isAgentRole(role: Role): boolean {
  return role === "AGENT" || role === "SUPER_AGENT";
}

export async function requireAgent(minTier: "AGENT" | "SUPER_AGENT" = "AGENT"): Promise<User> {
  const user = await requireUser();
  if (user.status !== "ACTIVE") {
    throw new AuthError("账号已被禁用", 403, "BANNED");
  }
  if (minTier === "SUPER_AGENT" && user.role !== "SUPER_AGENT") {
    throw new AuthError("需要超级代理商权限", 403, "FORBIDDEN");
  }
  if (user.role !== "AGENT" && user.role !== "SUPER_AGENT") {
    throw new AuthError("需要认证代理商权限", 403, "FORBIDDEN");
  }
  return user;
}

export async function sendEmailVerificationCode(params: {
  email: string;
  purpose: "REGISTER" | "RESET_PASSWORD";
  ip: string;
}): Promise<{ ok: boolean; devCode?: string }> {
  const email = params.email.trim().toLowerCase();

  const rlEmail = await checkRateLimit(`email_code:email:${email}`, 1, 60);
  if (!rlEmail.allowed) {
    throw new AuthError(`发送过于频繁，请 ${rlEmail.resetIn} 秒后再试`, 429, "RATE_LIMITED");
  }
  const rlIp = await checkRateLimit(`email_code:ip:${params.ip}`, 10, 3600);
  if (!rlIp.allowed) {
    throw new AuthError("请求次数过多，请稍后再试", 429, "RATE_LIMITED");
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = sha256(`${email}:${params.purpose}:${code}`);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.emailCode.create({
    data: {
      email,
      codeHash,
      purpose: params.purpose,
      expiresAt,
    },
  });

  const site = await getSetting("site");
  const purposeLabel = params.purpose === "REGISTER" ? "注册验证" : "重置密码";
  const mailResult = await sendMail({
    to: email,
    subject: `[${site.name}] 您的${purposeLabel}验证码：${code}`,
    html: `<p>您的验证码是：<strong style="font-size:20px;">${code}</strong></p><p>10 分钟内有效，请勿泄露给他人。</p>`,
  });

  if (!mailResult.sent && process.env.NODE_ENV !== "production") {
    console.info(`[DEV Email Code] ${email} (${params.purpose}): ${code}`);
    return { ok: true, devCode: code };
  }

  return { ok: true };
}

export async function verifyEmailVerificationCode(params: {
  email: string;
  code: string;
  purpose: "REGISTER" | "RESET_PASSWORD";
}): Promise<boolean> {
  const email = params.email.trim().toLowerCase();
  const rl = await checkRateLimit(`email_code:verify:${email}:${params.purpose}`, 6, 600);
  if (!rl.allowed) {
    await prisma.emailCode.updateMany({
      where: { email, purpose: params.purpose, usedAt: null },
      data: { usedAt: new Date() },
    });
    return false;
  }

  const codeHash = sha256(`${email}:${params.purpose}:${params.code.trim()}`);
  const record = await prisma.emailCode.findFirst({
    where: {
      email,
      purpose: params.purpose,
      codeHash,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) return false;

  await prisma.emailCode.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });
  return true;
}

export async function registerUser(params: {
  email: string;
  password: string;
  nickname?: string;
  affCodeCookie?: string | null;
  agentInviteCode?: string | null;
}): Promise<User> {
  const email = params.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AuthError("该邮箱已注册", 409, "EMAIL_EXISTS");
  }

  let role: Role = "USER";
  let referrerId: string | null = null;
  let parentAgentId: string | null = null;

  const cleanInvite = params.agentInviteCode?.trim().toUpperCase();
  if (cleanInvite) {
    const superAgent = await prisma.user.findUnique({
      where: { affCode: cleanInvite },
      select: { id: true, role: true, status: true, email: true },
    });
    if (
      superAgent &&
      superAgent.status === "ACTIVE" &&
      superAgent.role === "SUPER_AGENT" &&
      superAgent.email.toLowerCase() !== email
    ) {
      role = "AGENT";
      parentAgentId = superAgent.id;
      referrerId = superAgent.id;
    }
  }

  if (!referrerId && params.affCodeCookie) {
    const referrer = await prisma.user.findUnique({
      where: { affCode: params.affCodeCookie.trim().toUpperCase() },
      select: { id: true, status: true, email: true },
    });
    if (referrer && referrer.status === "ACTIVE" && referrer.email.toLowerCase() !== email) {
      referrerId = referrer.id;
    }
  }

  let affCode = generateAffCode();
  for (let i = 0; i < 5; i++) {
    const clash = await prisma.user.findUnique({ where: { affCode } });
    if (!clash) break;
    affCode = generateAffCode();
  }

  const passwordHash = await hashPassword(params.password);

  return prisma.user.create({
    data: {
      email,
      passwordHash,
      nickname: params.nickname?.trim() || email.split("@")[0],
      role,
      emailVerified: true,
      affCode,
      referrerId,
      parentAgentId,
      vipLevel: 1,
    },
  });
}

export async function authenticateUser(email: string, password: string): Promise<User> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user) {
    // 执行一次虚拟哈希比较，抹平邮箱存在与不存在的响应耗时差异
    await verifyPassword(password, DUMMY_BCRYPT_HASH);
    throw new AuthError("邮箱或密码错误", 401, "INVALID_CREDENTIALS");
  }
  if (user.status !== "ACTIVE") {
    throw new AuthError("账号已被禁用", 403, "BANNED");
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new AuthError("邮箱或密码错误", 401, "INVALID_CREDENTIALS");
  }
  return user;
}
