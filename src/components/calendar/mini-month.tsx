"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, keyToEpochDay, monthRange, shiftMonth, startOfWeek, weekdayOf, type DateKey } from "@/lib/calculations/dates";
import { fmt, orderedWeekdays, WEEKDAY_SHORT } from "@/lib/format";
import { cn } from "@/lib/utils";

export function isoWeek(key: DateKey): number {
  // Thursday of this ISO week decides the year.
  const dow = (weekdayOf(key) + 6) % 7; // Mon=0
  const thursday = addDays(key, 3 - dow);
  const yearStart = `${thursday.slice(0, 4)}-01-01`;
  return Math.floor((keyToEpochDay(thursday) - keyToEpochDay(yearStart)) / 7) + 1;
}

export function monthMatrix(month: string, weekStart: 0 | 1): DateKey[][] {
  const { start, end } = monthRange(month);
  let cursor = startOfWeek(start, weekStart);
  const weeks: DateKey[][] = [];
  while (cursor <= end || weeks.length < 5) {
    const week: DateKey[] = [];
    for (let i = 0; i < 7; i += 1) week.push(addDays(cursor, i));
    weeks.push(week);
    cursor = addDays(cursor, 7);
    if (weeks.length === 6) break;
  }
  return weeks;
}

export function MiniMonth({
  month,
  onMonthChange,
  selected,
  today,
  weekStart,
  onSelect,
  marks,
  variant = "dark",
  showWeekNumbers,
  className,
}: {
  month: string;
  onMonthChange: (m: string) => void;
  selected?: DateKey;
  today: DateKey;
  weekStart: 0 | 1;
  onSelect: (d: DateKey) => void;
  marks?: Set<DateKey>;
  variant?: "dark" | "light";
  showWeekNumbers?: boolean;
  className?: string;
}) {
  const dark = variant === "dark";
  const weeks = monthMatrix(month, weekStart);
  const days = orderedWeekdays(weekStart);
  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between">
        {dark ? (
          <p className="text-[15px] font-semibold">{fmt.monthYear(`${month}-01`)}</p>
        ) : (
          <button type="button" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label="Previous month" className="rounded-lg p-1.5 hover:bg-black/5">
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {dark ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label="Previous month" className="rounded-lg p-1.5 text-cal-muted hover:bg-white/10 hover:text-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => onMonthChange(shiftMonth(month, 1))} aria-label="Next month" className="rounded-lg p-1.5 text-cal-muted hover:bg-white/10 hover:text-white">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <span className="rounded-full bg-lavender px-3 py-1 text-[13px] font-semibold">{fmt.monthYear(`${month}-01`)}</span>
            <button type="button" onClick={() => onMonthChange(shiftMonth(month, 1))} aria-label="Next month" className="rounded-lg p-1.5 hover:bg-black/5">
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
      <table className="w-full table-fixed border-collapse text-center" role="grid" aria-label={fmt.monthYear(`${month}-01`)}>
        <thead>
          <tr>
            {days.map((d) => (
              <th key={d} scope="col" className={cn("pb-2 text-[11px] font-semibold", dark ? "text-cal-muted" : "text-muted uppercase")}>
                <abbr title={WEEKDAY_SHORT[d]} className="no-underline">
                  {dark ? WEEKDAY_SHORT[d].slice(0, 2) : WEEKDAY_SHORT[d].slice(0, 2).toUpperCase()}
                </abbr>
              </th>
            ))}
            {showWeekNumbers ? <th className="w-9" aria-label="Week number" /> : null}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((day) => {
                const inMonth = day.slice(0, 7) === month;
                const isToday = day === today;
                const isSel = day === selected;
                return (
                  <td key={day} className="p-0.5">
                    <button
                      type="button"
                      onClick={() => onSelect(day)}
                      aria-label={fmt.full(day)}
                      aria-current={isToday ? "date" : undefined}
                      aria-pressed={isSel}
                      className={cn(
                        "relative mx-auto grid h-8 w-8 place-items-center rounded-full text-[13px] font-medium transition-colors",
                        dark
                          ? cn(
                              !inMonth && "text-white/25",
                              inMonth && "text-cal-text",
                              isSel && !isToday && "bg-white/15",
                              isToday && "bg-cal-lime font-bold text-black",
                              !isToday && !isSel && "hover:bg-white/10",
                            )
                          : cn(
                              !inMonth && "text-subtle/60",
                              inMonth && (weekdayOf(day) === 0 || weekdayOf(day) === 6) && "text-subtle",
                              isToday && "bg-lavender-strong font-bold text-white",
                              isSel && !isToday && "ring-2 ring-lavender-strong",
                              !isToday && "hover:bg-black/5",
                            ),
                      )}
                    >
                      {Number(day.slice(8))}
                      {marks?.has(day) && !isToday ? (
                        <span className={cn("absolute bottom-0.5 h-1 w-1 rounded-full", dark ? "bg-cal-lime" : "bg-lavender-strong")} aria-hidden />
                      ) : null}
                    </button>
                  </td>
                );
              })}
              {showWeekNumbers ? (
                <td className="p-0.5">
                  <span className="rounded-md border border-line px-1 py-0.5 text-[10.5px] font-semibold text-muted">W{isoWeek(week[0])}</span>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
