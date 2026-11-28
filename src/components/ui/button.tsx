import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const variants: Record<string, string> = {
      default:
        "btn-shimmer bg-[#09090b] text-white border border-black/15 shadow-[0_10px_24px_-12px_rgba(9,9,11,0.5)] hover:bg-[#1c1c21] active:scale-[0.985] dark:bg-white dark:text-[#09090b] dark:border-white/15 dark:hover:bg-zinc-200",
      secondary:
        "bg-[#f3f1ec] text-[#09090b] border border-black/[0.08] hover:bg-[#e8e5dc] active:scale-[0.985] dark:bg-white/10 dark:text-zinc-100 dark:border-white/10 dark:hover:bg-white/15",
      outline:
        "border border-black/[0.1] bg-white text-[#09090b] shadow-[0_2px_8px_-4px_rgba(9,9,11,0.08)] hover:border-black/28 hover:bg-[#faf9f6] active:scale-[0.985] dark:border-white/12 dark:bg-white/[0.04] dark:text-zinc-100 dark:hover:border-white/28 dark:hover:bg-white/[0.08]",
      ghost:
        "hover:bg-black/[0.05] text-zinc-600 hover:text-[#09090b] dark:hover:bg-white/[0.08] dark:text-zinc-400 dark:hover:text-white",
      destructive:
        "bg-red-600 text-white border border-red-600/20 shadow-[0_10px_22px_-12px_rgba(220,38,38,0.5)] hover:bg-red-700 active:scale-[0.985]",
    };
    const sizes: Record<string, string> = {
      default: "h-10 px-4 py-2 text-sm",
      sm: "h-8.5 px-3.5 text-xs",
      lg: "h-12 px-6 text-sm font-semibold",
      icon: "h-9 w-9",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090b]/40 dark:focus-visible:ring-white/40 disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
