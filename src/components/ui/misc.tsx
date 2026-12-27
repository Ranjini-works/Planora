import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toneClass } from "@/config/branding";

export function Card({ className, children, tone, as: Tag = "section" }: { className?: string; children: ReactNode; tone?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={cn(tone ? cn("card-soft", toneClass(tone)) : "card", "p-5", className)}>{children}</Tag>;
}

export function CardHeader({ title, eyebrow, action, className }: { title?: ReactNode; eyebrow?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        {title ? <h2 className="text-[19px] font-bold tracking-tight">{title}</h2> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}
        <h1 className="text-[30px] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[38px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  tone = "lavender",
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  tone?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className={cn("mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--tone-bg)] text-[var(--tone-ink)]", toneClass(tone))}>
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-emph">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function LoadingCards({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4", className)} role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-[20px]" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-[20px] border border-danger/30 bg-danger-soft p-5 text-sm">
      <p className="font-semibold text-danger">Couldn&apos;t load this right now.</p>
      <p className="mt-1 text-muted">{message ?? "Check your connection and try again."}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-3 font-semibold text-ink underline underline-offset-4">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-[var(--tone-bg)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--tone-ink)]",
        toneClass(tone),
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DatePill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-medium", className)}>
      {children}
    </span>
  );
}

/** Round animated checkbox used for tasks and habits. */
export function CheckCircle({
  checked,
  onToggle,
  label,
  size = "md",
  tone = "sage",
  disabled,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  size?: "sm" | "md" | "lg";
  tone?: string;
  disabled?: boolean;
}) {
  const dims = { sm: "h-5 w-5", md: "h-6 w-6", lg: "h-8 w-8" }[size];
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "press grid shrink-0 place-items-center rounded-full border-2 transition-all duration-200",
        toneClass(tone),
        dims,
        checked ? "border-[var(--tone-ink)] bg-[var(--tone-ink)] text-white" : "border-line-strong bg-white hover:border-[var(--tone-ink)]",
      )}
    >
      {checked ? <Check className="animate-pop h-[60%] w-[60%]" strokeWidth={3} /> : null}
    </button>
  );
}

/** Square checkbox matching image 1's task list. */
export function CheckSquare({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        "press grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-all",
        checked ? "border-sage-strong bg-sage-strong text-white" : "border-[#8d857b] bg-white hover:border-ink",
      )}
    >
      {checked ? <Check className="animate-pop h-4 w-4" strokeWidth={3} /> : null}
    </button>
  );
}

export function ProgressBar({ value, tone = "sage", className, label }: { value: number; tone?: string; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-black/[0.07]", toneClass(tone), className)}
    >
      <div className="h-full rounded-full bg-[var(--tone-ink)] transition-[width] duration-500 ease-out" style={{ width: `${v}%` }} />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 64,
  stroke = 7,
  tone = "sage",
  children,
  label,
  trackClass = "stroke-black/[0.08]",
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: string;
  children?: ReactNode;
  label?: string;
  trackClass?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("relative inline-grid place-items-center", toneClass(tone))} style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v)}%`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={trackClass} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="var(--tone-ink)"
          strokeDasharray={c}
          strokeDashoffset={c - (v / 100) * c}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      {children ? <div className="absolute inset-0 grid place-items-center text-center">{children}</div> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  dark,
  size = "md",
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
  dark?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex rounded-[12px] p-1",
        dark ? "bg-black/[0.12]" : "bg-surface-soft",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[9px] font-semibold transition-all duration-200",
            size === "sm" ? "px-2.5 py-1 text-[12.5px]" : "px-3.5 py-1.5 text-[13.5px]",
            value === o.value ? "bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: ReadonlyArray<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors",
            value === t.value ? "bg-sidebar text-white" : "text-muted hover:bg-black/5 hover:text-ink",
          )}
        >
          {t.label}
          {typeof t.count === "number" ? (
            <span className={cn("rounded-full px-1.5 text-[11px]", value === t.value ? "bg-white/20" : "bg-black/[0.06]")}>{t.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone: string;
  className?: string;
}) {
  return (
    <div className={cn("card-soft px-4 py-3.5", toneClass(tone), className)}>
      <p className="eyebrow !text-[10.5px] !text-[var(--tone-ink)]">{label}</p>
      <p className="mt-1 truncate text-[22px] leading-none font-bold tracking-tight sm:text-[30px]">{value}</p>
      {sub ? <p className="mt-2 truncate text-[13px] text-muted">{sub}</p> : null}
    </div>
  );
}

export function IconBubble({ icon: Icon, tone = "lavender", className }: { icon: LucideIcon; tone?: string; className?: string }) {
  return (
    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--tone-bg)] text-[var(--tone-ink)]", toneClass(tone), className)}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}
