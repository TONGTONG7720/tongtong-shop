import * as React from "react";
import { cn } from "@/lib/utils";

export { Button, type ButtonProps } from "./button";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-black/[0.08] bg-white text-[var(--card-foreground)] shadow-[0_14px_38px_-26px_rgba(9,9,11,0.14)] transition-colors duration-200 dark:border-white/10 dark:bg-[#10121a] dark:shadow-[0_20px_50px_-28px_rgba(0,0,0,0.75)]",
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "flex h-10 w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3.5 py-2 text-sm text-[var(--foreground)] placeholder:text-zinc-400 transition-all focus-visible:outline-none focus-visible:border-[#09090b] focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-black/[0.05] disabled:opacity-50 dark:border-white/12 dark:bg-white/[0.04] dark:focus-visible:border-white/40 dark:focus-visible:bg-white/[0.07] dark:focus-visible:ring-white/[0.08]",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-[96px] w-full rounded-xl border border-black/[0.1] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[var(--foreground)] placeholder:text-zinc-400 transition-all focus-visible:outline-none focus-visible:border-[#09090b] focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-black/[0.05] disabled:opacity-50 dark:border-white/12 dark:bg-white/[0.04] dark:focus-visible:border-white/40 dark:focus-visible:bg-white/[0.07] dark:focus-visible:ring-white/[0.08]",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "orange" | "green" | "outline" | "danger";
}) {
  const styles: Record<string, string> = {
    default:
      "bg-[#f3f1ec] text-[#09090b] border border-black/[0.07] dark:bg-white/10 dark:text-zinc-100 dark:border-white/10",
    orange:
      "bg-amber-500/12 text-amber-800 border border-amber-500/25 dark:text-amber-300 dark:border-amber-400/25",
    green:
      "bg-emerald-500/12 text-emerald-700 border border-emerald-500/25 dark:text-emerald-300 dark:border-emerald-400/25",
    outline:
      "border border-black/[0.1] text-zinc-600 bg-transparent dark:border-white/15 dark:text-zinc-300",
    danger:
      "bg-red-500/10 text-red-600 border border-red-500/25 dark:text-red-400 dark:border-red-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
