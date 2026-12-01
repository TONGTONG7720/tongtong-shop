import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(value: string | number | { toString(): string }): string {
  const num = Number(typeof value === "object" && value !== null ? value.toString() : value);
  return Number.isFinite(num) ? num.toFixed(2) : "0.00";
}

export function formatDateTime(date: Date | string | null | undefined, locale = "zh-CN"): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * 将商品访问路径 Slug 规范化为 URL 安全格式：去除空格、前缀路径和特殊符号并转为小写连字符。
 */
export function normalizeProductSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?(?:en|zh)?\/?products\/+/i, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/[\s_/?#&%\\]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return cleaned || `item-${Date.now().toString(36)}`;
}
