"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { layoutDay } from "@/lib/calculations/calendar-layout";
import { minutesToTime, type DateKey } from "@/lib/calculations/dates";
import { fmt, formatTime } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { CalItem } from "./use-calendar-items";

const HOUR = 56;
const SNAP = 15;

function hourLabel(h: number) {
  if (h === 0) return "12 am";
  if (h === 12) return "12 pm";
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

interface DragState {
  item: CalItem;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  moved: boolean;
  colWidth: number;
}

export const TimeGrid = memo(function TimeGrid({
  days,
  byDate,
  today,
  nowMin,
  tzLabel,
  onSlot,
  onItem,
  onMove,
  onDayClick,
  selected,
}: {
  days: DateKey[];
  byDate: Map<DateKey, CalItem[]>;
  today: DateKey;
  nowMin: number;
  tzLabel: string;
  onSlot: (date: DateKey, startMin: number) => void;
  onItem: (item: CalItem) => void;
  onMove: (item: CalItem, date: DateKey, startMin: number) => void;
  onDayClick: (date: DateKey) => void;
  selected?: DateKey;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const colRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const single = days.length === 1;

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const target = days.includes(today) ? Math.max(0, nowMin - 90) : 7 * 60;
    el.scrollTop = (target / 60) * HOUR;
    // Bring today's column into view on narrow screens.
    const idx = days.indexOf(today);
    if (idx > 0 && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, idx * (el.scrollWidth / (days.length + 0.5)) - 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0], days.length]);

  const layouts = useMemo(() => {
    const map = new Map<DateKey, ReturnType<typeof layoutDay>>();
    for (const d of days) {
      const timed = (byDate.get(d) ?? []).filter((i) => !i.allDay && i.startMin !== null);
      map.set(d, layoutDay(timed.map((i) => ({ key: i.key, start: i.startMin!, end: i.endMin ?? i.startMin! + 30 }))));
    }
    return map;
  }, [days, byDate]);

  const hasAllDay = days.some((d) => (byDate.get(d) ?? []).some((i) => i.allDay));

  function canDrag(item: CalItem) {
    return item.kind === "event" && !!item.event && item.event.recurrence_freq === "none" && !item.allDay && item.spanStart === item.spanEnd;
  }

  function onPointerDown(e: React.PointerEvent, item: CalItem) {
    if (!canDrag(item) || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ item, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, moved: false, colWidth: colRef.current?.getBoundingClientRect().width ?? 120 });
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.abs(dx) > 4 || Math.abs(dy) > 4 });
  }
  function onPointerUp() {
    if (!drag) return;
    const { item, dx, dy, moved, colWidth } = drag;
    setDrag(null);
    if (!moved) return onItem(item);
    const deltaMin = Math.round(((dy / HOUR) * 60) / SNAP) * SNAP;
    const deltaDays = single ? 0 : Math.round(dx / colWidth);
    const idx = days.indexOf(item.date) + deltaDays;
    const date = days[Math.max(0, Math.min(days.length - 1, idx))];
    const duration = (item.endMin ?? item.startMin! + 30) - item.startMin!;
    const start = Math.max(0, Math.min(24 * 60 - duration, item.startMin! + deltaMin));
    if (date !== item.date || start !== item.startMin) onMove(item, date, start);
  }

  const cols = `56px repeat(${days.length}, minmax(${single ? "0" : "104px"}, 1fr))`;

  return (
    <div ref={scroller} className="scrollbar-thin relative h-full overflow-auto overscroll-contain rounded-[22px] bg-white">
      <div style={{ minWidth: single ? undefined : 56 + days.length * 104 }}>
        {/* Day header (image 3) */}
        <div className="sticky top-0 z-20 grid gap-2 bg-white/95 px-2 pt-2 pb-2 backdrop-blur" style={{ gridTemplateColumns: cols }}>
          <div className="sticky left-0 z-10 grid place-items-center rounded-2xl bg-cal-lime/80 text-[10px] font-bold text-black [writing-mode:vertical-rl] rotate-180" aria-label={`Time zone ${tzLabel}`}>
            {tzLabel}
          </div>
          {days.map((d) => {
            const isToday = d === today;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onDayClick(d)}
                aria-label={`Open ${fmt.full(d)}`}
                className={cn(
                  "flex items-baseline justify-center gap-1.5 rounded-2xl px-2 py-3 transition-colors",
                  isToday ? "bg-white shadow-[0_2px_10px_rgba(0,0,0,0.08)] ring-1 ring-black/5" : d === selected ? "bg-cal-lime/60" : "bg-cal-header hover:bg-[#dde2e6]",
                )}
              >
                <span className={cn("text-[13px] lowercase", isToday ? "text-lavender-strong" : "text-black/55")}>{fmt.weekdayShort(d)}</span>
                <span className={cn("text-[26px] leading-none font-semibold tracking-tight", isToday ? "text-[#8b78d6]" : "text-black/85")}>{fmt.dayNum(d)}</span>
              </button>
            );
          })}
        </div>

        {hasAllDay ? (
          <div className="grid gap-2 border-b border-black/5 px-2 pb-2" style={{ gridTemplateColumns: cols }}>
            <div className="sticky left-0 z-10 bg-white pt-1 text-right text-[11px] font-medium text-black/40">all day</div>
            {days.map((d) => (
              <div key={d} className="flex min-w-0 flex-col gap-1">
                {(byDate.get(d) ?? [])
                  .filter((i) => i.allDay)
                  .map((i) => (
                    <button
                      key={i.key}
                      type="button"
                      onClick={() => onItem(i)}
                      className={cn("truncate rounded-lg bg-[var(--tone-bg)] px-2 py-1 text-left text-[12px] font-semibold text-black/75", toneClass(i.tone), i.status === "cancelled" && "line-through opacity-60")}
                    >
                      {i.title}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        ) : null}

        {/* Grid body */}
        <div className="relative grid px-2" style={{ gridTemplateColumns: cols, height: 24 * HOUR + 16 }} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => setDrag(null)}>
          <div className="sticky left-0 z-10 bg-white">
            {Array.from({ length: 24 }).map((_, h) => (
              <div key={h} className="relative text-right text-[12px] text-black/45" style={{ height: HOUR }}>
                <span className="absolute -top-2 right-2">{h === 0 ? "" : hourLabel(h)}</span>
              </div>
            ))}
          </div>
          {days.map((d, colIdx) => {
            const dayItems = (byDate.get(d) ?? []).filter((i) => !i.allDay && i.startMin !== null);
            const layout = layouts.get(d);
            return (
              <div
                key={d}
                ref={colIdx === 0 ? colRef : undefined}
                className="relative border-l border-black/[0.05]"
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const min = Math.floor((((e.clientY - rect.top) / HOUR) * 60) / 30) * 30;
                  onSlot(d, Math.max(0, Math.min(23 * 60 + 30, min)));
                }}
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <div key={h} className="pointer-events-none border-t border-black/[0.06]" style={{ height: HOUR }} />
                ))}
                {d === today ? (
                  <div className="pointer-events-none absolute right-0 left-0 z-10 flex items-center" style={{ top: (nowMin / 60) * HOUR }} aria-label={`Current time ${formatTime(minutesToTime(nowMin))}`}>
                    <span className="-ml-1 h-2.5 w-2.5 rounded-full bg-[#7a64d8]" />
                    <span className="h-[2px] flex-1 bg-[#7a64d8]" />
                  </div>
                ) : null}
                {dayItems.map((i) => {
                  const p = layout?.get(i.key) ?? { column: 0, columns: 1 };
                  const top = (i.startMin! / 60) * HOUR;
                  const height = Math.max(22, (((i.endMin ?? i.startMin! + 30) - i.startMin!) / 60) * HOUR - 3);
                  const isDragging = drag?.item.key === i.key && drag.moved;
                  const short = height < 44;
                  return (
                    <button
                      key={i.key}
                      type="button"
                      onPointerDown={(e) => onPointerDown(e, i)}
                      onClick={(e) => {
                        // Drag-capable items open via pointerup; keyboard "click" still works.
                        if (canDrag(i) && e.detail !== 0) return;
                        onItem(i);
                      }}
                      aria-label={`${i.title}, ${formatTime(minutesToTime(i.startMin!))} to ${formatTime(minutesToTime(i.endMin ?? i.startMin!))}`}
                      className={cn(
                        "absolute overflow-hidden rounded-[12px] bg-[var(--tone-bg)] px-2 py-1.5 text-left transition-shadow hover:shadow-md focus-visible:z-20",
                        toneClass(i.tone),
                        i.kind === "class" && "border-l-[3px] border-[var(--tone-ink)]",
                        i.kind === "assignment" && "border border-dashed border-[var(--tone-ink)]",
                        i.status === "cancelled" && "opacity-55 [&_p:first-child]:line-through",
                        i.status === "completed" && "opacity-70",
                        canDrag(i) && "cursor-grab touch-none active:cursor-grabbing",
                        isDragging && "z-30 shadow-xl ring-2 ring-black/20",
                      )}
                      style={{
                        top,
                        height,
                        left: `calc(${(p.column / p.columns) * 100}% + 3px)`,
                        width: `calc(${100 / p.columns}% - 6px)`,
                        transform: isDragging ? `translate(${single ? 0 : drag!.dx}px, ${drag!.dy}px)` : undefined,
                      }}
                    >
                      <p className={cn("truncate font-semibold text-black/75", short ? "text-[11.5px]" : "text-[12.5px]")}>{i.title}</p>
                      {!short ? (
                        <p className="truncate text-[11.5px] text-black/45">
                          {formatTime(minutesToTime(i.startMin!))} – {formatTime(minutesToTime(i.endMin ?? i.startMin!))}
                          {i.location ? ` · ${i.location}` : ""}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
