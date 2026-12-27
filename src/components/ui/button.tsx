import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "lime";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  primary: "bg-sidebar text-white hover:bg-[#3b3732] shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-white hover:border-[#c8bdae]",
  soft: "bg-[var(--tone-bg,var(--bloom-surface-soft))] text-[var(--tone-ink,var(--bloom-text))] hover:brightness-[0.97]",
  ghost: "text-ink hover:bg-black/[0.05]",
  danger: "bg-danger text-white hover:brightness-95",
  lime: "bg-cal-lime text-black hover:bg-cal-lime-2",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px]",
  md: "h-10 px-4 text-sm gap-2 rounded-[var(--radius-control)]",
  lg: "h-12 px-5 text-[15px] gap-2 rounded-[14px]",
  icon: "h-10 w-10 rounded-[var(--radius-control)]",
  "icon-sm": "h-8 w-8 rounded-[10px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "press inline-flex shrink-0 select-none items-center justify-center font-semibold whitespace-nowrap transition-[background,color,box-shadow,transform,filter] duration-150 disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
});
