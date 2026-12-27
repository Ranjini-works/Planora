"use client";

import { Check } from "lucide-react";
import { TONE_OPTIONS } from "@/lib/options";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";

export function TonePicker({ value, onChange, label = "Colour" }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {TONE_OPTIONS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={value === t.value}
            aria-label={t.label}
            title={t.label}
            onClick={() => onChange(t.value)}
            className={cn(
              "grid h-8 w-8 place-items-center rounded-full border-2 bg-[var(--tone-bg)] text-[var(--tone-ink)] transition-transform hover:scale-110",
              toneClass(t.value),
              value === t.value ? "border-[var(--tone-ink)]" : "border-transparent",
            )}
          >
            {value === t.value ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

export function WeekdayPicker({ value, onChange, weekStart = 1, label = "Days" }: { value: number[]; onChange: (v: number[]) => void; weekStart?: 0 | 1; label?: string }) {
  const order = weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {order.map((d) => {
          const on = value.includes(d);
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort())}
              className={cn(
                "h-9 min-w-11 rounded-full px-2.5 text-[13px] font-semibold transition-colors",
                on ? "bg-sidebar text-white" : "border border-line-strong bg-white text-muted hover:text-ink",
              )}
            >
              {names[d]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
