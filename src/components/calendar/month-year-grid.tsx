"use client";

import { memo } from "react";
import { minutesToTime, type DateKey } from "@/lib/calculations/dates";
import { fmt, formatTime, orderedWeekdays, WEEKDAY_SHORT } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import { monthMatrix } from "./mini-month";
import type { CalItem } from "./use-calendar-items";

export const MonthGrid = memo(function MonthGrid({
  month,
  weekStart,
  today,
  byDate,
  onDay,
  onItem,
}: {
  month: string;
  weekStart: 0 | 1;
  today: DateKey;
  byDate: Map<DateKey, CalItem[]>;
  onDay: (d: DateKey) => void;
  onItem: (i: CalItem) => void;
}) {
  const weeks = monthMatrix(month, weekStart);
  return (
    <div className="scrollbar-thin flex h-full flex-col overflow-y-auto rounded-[22px] bg-white">
      <div className="sticky top-0 z-10 grid grid-cols-7 gap-1 bg-white px-1.5 pt-2 pb-1 sm:gap-1.5 sm:px-2">
        {orderedWeekdays(weekStart).map((d) => (
          <div key={d} className="rounded-xl bg-cal-header py-2 text-center text-[12px] font-semibold text-black/55 lowercase">
            {WEEKDAY_SHORT[d]}
          </div>
        ))}
      </div>
      <div className="grid flex-1 auto-rows-fr grid-cols-7 gap-px p-1.5 sm:p-2" role="grid" aria-label={fmt.monthYear(`${month}-01`)}>
        {weeks.flat().map((day) => {
          const items = byDate.get(day) ?? [];
          const inMonth = day.slice(0, 7) === month;
          const isToday = day === today;
          return (
            <div
              key={day}
              role="gridcell"
              className={cn("flex min-h-[64px] min-w-0 flex-col rounded-lg p-0.5 sm:min-h-[104px] sm:rounded-xl sm:p-1.5", inMonth ? "bg-white" : "bg-black/[0.02]", "border border-black/[0.05]")}
            >
              <button
                type="button"
                onClick={() => onDay(day)}
                aria-label={`${fmt.full(day)}, ${items.length} items`}
                className={cn(
                  "mb-1 grid h-7 w-7 place-items-center self-center rounded-full text-[13px] font-semibold transition-colors sm:self-start",
                  isToday ? "bg-cal-lime text-black" : inMonth ? "text-black/80 hover:bg-black/5" : "text-black/30",
                )}
              >
                {Number(day.slice(8))}
              </button>
              {/* Phones: compact colour dots, tap the day for details */}
              {items.length ? (
                <button type="button" onClick={() => onDay(day)} aria-hidden tabIndex={-1} className="flex flex-wrap justify-center gap-0.5 px-0.5 sm:hidden">
                  {items.slice(0, 4).map((i) => (
                    <span key={i.key} className={cn("h-1.5 w-1.5 rounded-full bg-[var(--tone-ink)]", toneClass(i.tone))} />
                  ))}
                  {items.length > 4 ? <span className="text-[9px] leading-none font-bold text-black/50">+{items.length - 4}</span> : null}
                </button>
              ) : null}
              <ul className="hidden min-w-0 space-y-0.5 sm:block">
                {items.slice(0, 3).map((i) => (
                  <li key={i.key} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onItem(i)}
                      className={cn(
                        "flex w-full min-w-0 items-center gap-1 rounded-md bg-[var(--tone-bg)] px-1.5 py-0.5 text-left text-[11.5px] font-medium text-black/75",
                        toneClass(i.tone),
                        i.status === "cancelled" && "line-through opacity-60",
                      )}
                      title={i.title}
                    >
                      <span className="hidden shrink-0 text-black/45 sm:inline">{i.allDay || i.startMin === null ? "" : formatTime(minutesToTime(i.startMin))}</span>
                      <span className="truncate">{i.title}</span>
                    </button>
                  </li>
                ))}
                {items.length > 3 ? (
                  <li>
                    <button type="button" onClick={() => onDay(day)} className="px-1.5 text-[11.5px] font-semibold text-black/50 hover:text-black">
                      +{items.length - 3} more
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export const YearGrid = memo(function YearGrid({
  year,
  weekStart,
  today,
  counts,
  onMonth,
  onDay,
}: {
  year: number;
  weekStart: 0 | 1;
  today: DateKey;
  counts: Map<DateKey, number>;
  onMonth: (m: string) => void;
  onDay: (d: DateKey) => void;
}) {
  return (
    <div className="scrollbar-thin h-full overflow-auto rounded-[22px] bg-white p-3 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((m) => (
          <section key={m} className="rounded-2xl border border-black/[0.06] p-3" aria-label={fmt.monthYear(`${m}-01`)}>
            <button type="button" onClick={() => onMonth(m)} className="mb-2 rounded-lg px-1.5 py-0.5 text-[15px] font-semibold hover:bg-cal-lime/60">
              {fmt.month(`${m}-01`)}
            </button>
            <div className="grid grid-cols-7 text-center text-[10.5px] font-semibold text-black/40">
              {orderedWeekdays(weekStart).map((d) => (
                <span key={d}>{WEEKDAY_SHORT[d][0]}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-y-0.5 text-center">
              {monthMatrix(m, weekStart)
                .flat()
                .map((day) => {
                  const inMonth = day.slice(0, 7) === m;
                  if (!inMonth) return <span key={day} />;
                  const n = counts.get(day) ?? 0;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => onDay(day)}
                      aria-label={`${fmt.full(day)}${n ? `, ${n} items` : ""}`}
                      className={cn(
                        "relative mx-auto grid h-7 w-7 place-items-center rounded-full text-[12px] transition-colors",
                        day === today ? "bg-cal-lime font-bold text-black" : n ? "font-semibold text-black hover:bg-black/5" : "text-black/55 hover:bg-black/5",
                      )}
                    >
                      {Number(day.slice(8))}
                      {n && day !== today ? <span className={cn("absolute bottom-0.5 h-1 rounded-full bg-[#8b78d6]", n > 2 ? "w-3" : "w-1")} /> : null}
                    </button>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
});
