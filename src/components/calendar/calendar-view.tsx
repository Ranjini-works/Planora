"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { ErrorState, Segmented } from "@/components/ui/misc";
import { TonePicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import {
  addDays,
  addMonthsClamped,
  isDateKey,
  minutesOfDay,
  minutesToTime,
  monthKey,
  startOfWeek,
  zoneOffsetMinutes,
  zonedToInstant,
  type DateKey,
} from "@/lib/calculations/dates";
import { fmt } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { CalendarCategory, CalendarEvent } from "@/types/db";
import { EventFormDialog, type EventDefaults } from "./event-form";
import { EventDetailsDialog } from "./event-details";
import { MiniMonth, monthMatrix } from "./mini-month";
import { MonthGrid, YearGrid } from "./month-year-grid";
import { TimeGrid } from "./time-grid";
import { groupByDate, useCalendarItems, type CalItem, type LinkedToggles } from "./use-calendar-items";

type View = "year" | "month" | "week" | "day";
const VIEWS: { value: View; label: string }[] = [
  { value: "year", label: "Year" },
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
];
const LINKED_KEY = "bloom.calendar.linked";

function tzLabel(tz: string): string {
  const off = zoneOffsetMinutes(new Date(), tz);
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `GMT${sign}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, "0")}` : ""}`;
}

export function CalendarView() {
  const params = useSearchParams();
  const router = useRouter();
  const { profile } = useProfile();
  const { today, tz, time } = useNow();
  const weekStart = profile.week_start;

  const initialView = (params.get("view") as View) || "week";
  const initialDate = params.get("date");
  const [view, setView] = useState<View>(VIEWS.some((v) => v.value === initialView) ? initialView : "week");
  const [cursor, setCursor] = useState<DateKey>(initialDate && isDateKey(initialDate) ? initialDate : today);
  const [miniMonth, setMiniMonth] = useState(monthKey(cursor));
  const [linked, setLinked] = useState<LinkedToggles>({ classes: true, assignments: true, tasks: false });
  const [selectedItem, setSelectedItem] = useState<CalItem | null>(null);
  const [form, setForm] = useState<{ open: boolean; event?: CalendarEvent | null; defaults?: EventDefaults }>({ open: false });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState<{ open: boolean; category?: CalendarCategory }>({ open: false });
  const { update: updateEvent } = useTable<CalendarEvent>("calendar_events");
  const { update: updateCategory } = useTable<CalendarCategory>("calendar_categories", ["calendar_events"]);
  const toast = useToast();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LINKED_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setLinked({ classes: true, assignments: true, tasks: false, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }
  }, []);
  const toggleLinked = (k: keyof LinkedToggles) =>
    setLinked((l) => {
      const next = { ...l, [k]: !l[k] };
      localStorage.setItem(LINKED_KEY, JSON.stringify(next));
      return next;
    });

  const range = useMemo(() => {
    if (view === "day") return { from: cursor, to: cursor };
    if (view === "week") {
      const s = startOfWeek(cursor, weekStart);
      return { from: s, to: addDays(s, 6) };
    }
    if (view === "month") {
      const weeks = monthMatrix(monthKey(cursor), weekStart);
      return { from: weeks[0][0], to: weeks[weeks.length - 1][6] };
    }
    const y = cursor.slice(0, 4);
    return { from: `${y}-01-01`, to: `${y}-12-31` };
  }, [view, cursor, weekStart]);

  // Mini month dots need the visible month even when the main view is week/day.
  const markRange = useMemo(() => {
    const weeks = monthMatrix(miniMonth, weekStart);
    return { from: weeks[0][0] < range.from ? weeks[0][0] : range.from, to: weeks[weeks.length - 1][6] > range.to ? weeks[weeks.length - 1][6] : range.to };
  }, [miniMonth, weekStart, range]);

  const { items: allItems, categories, error, refetch } = useCalendarItems(markRange.from, markRange.to, tz, linked);
  const items = useMemo(() => allItems.filter((i) => i.date >= range.from && i.date <= range.to), [allItems, range]);
  const byDate = useMemo(() => groupByDate(items), [items]);
  const marks = useMemo(() => new Set(allItems.map((i) => i.date)), [allItems]);
  const counts = useMemo(() => {
    const m = new Map<DateKey, number>();
    for (const i of items) m.set(i.date, (m.get(i.date) ?? 0) + 1);
    return m;
  }, [items]);

  // Deep link from notifications: ?event=<id>
  const deepEvent = params.get("event");
  useEffect(() => {
    if (!deepEvent) return;
    const it = items.find((i) => i.id === deepEvent);
    if (it) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedItem(it);
      router.replace("/calendar");
    }
  }, [deepEvent, items, router]);

  const go = useCallback(
    (dir: -1 | 1) => {
      setCursor((c) => {
        const next = view === "day" ? addDays(c, dir) : view === "week" ? addDays(c, 7 * dir) : view === "month" ? addMonthsClamped(c, dir) : addMonthsClamped(c, 12 * dir);
        setMiniMonth(monthKey(next));
        return next;
      });
    },
    [view],
  );

  const jump = (d: DateKey, v?: View) => {
    setCursor(d);
    setMiniMonth(monthKey(d));
    if (v) setView(v);
  };

  // Keyboard: arrows move, t = today, m/w/d/y switch views.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "t") jump(today);
      else if (e.key === "m") setView("month");
      else if (e.key === "w") setView("week");
      else if (e.key === "d") setView("day");
      else if (e.key === "y") setView("year");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, today]);

  const title =
    view === "year"
      ? cursor.slice(0, 4)
      : view === "day"
        ? fmt.long(cursor)
        : view === "week"
          ? (() => {
              const s = range.from;
              const e = range.to;
              return s.slice(0, 7) === e.slice(0, 7) ? fmt.monthYear(s) : `${fmt.monthShort(s)} – ${fmt.monthShort(e)} ${e.slice(0, 4)}`;
            })()
          : fmt.monthYear(cursor);

  const days = view === "day" ? [cursor] : view === "week" ? Array.from({ length: 7 }, (_, i) => addDays(range.from, i)) : [];

  async function moveItem(item: CalItem, date: DateKey, startMin: number) {
    const ev = item.event;
    if (!ev) return;
    const duration = new Date(ev.end_at).getTime() - new Date(ev.start_at).getTime();
    const start = zonedToInstant(date, minutesToTime(startMin), tz);
    await updateEvent.mutateAsync({ id: ev.id, start_at: start.toISOString(), end_at: new Date(start.getTime() + duration).toISOString() });
    toast.success(`Moved to ${fmt.short(date)}, ${minutesToTime(startMin)}`, {
      label: "Undo",
      onClick: () => updateEvent.mutate({ id: ev.id, start_at: ev.start_at, end_at: ev.end_at }),
    });
  }

  const sidebar = (
    <div className="space-y-3">
      <div className="rounded-[22px] bg-cal-panel p-4">
        <MiniMonth
          month={miniMonth}
          onMonthChange={setMiniMonth}
          selected={cursor}
          today={today}
          weekStart={weekStart}
          marks={marks}
          onSelect={(d) => {
            jump(d, view === "year" || view === "month" ? "day" : view);
            setSidebarOpen(false);
          }}
        />
      </div>
      <SidebarSection title="My calendars">
        <ul className="space-y-1">
          {categories.map((c) => (
            <li key={c.id} className="group flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateCategory.mutate({ id: c.id, is_visible: !c.is_visible })}
                className="flex flex-1 items-center gap-2.5 rounded-lg px-1 py-1.5 text-left text-[13.5px] hover:bg-white/5"
                aria-pressed={c.is_visible}
              >
                <span
                  className={cn("grid h-4 w-4 place-items-center rounded border", toneClass(c.color), c.is_visible ? "border-[var(--tone-bg)] bg-[var(--tone-bg)]" : "border-white/30")}
                  aria-hidden
                />
                <span className={c.is_visible ? "text-cal-text" : "text-cal-muted line-through"}>{c.name}</span>
              </button>
              <button type="button" aria-label={`Edit ${c.name}`} onClick={() => setCategoryDialog({ open: true, category: c })}
                className="rounded-md p-1 text-cal-muted opacity-0 group-hover:opacity-100 hover:bg-white/10 focus:opacity-100">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setCategoryDialog({ open: true })} className="mt-2 flex items-center gap-2 px-1 text-[13px] font-semibold text-cal-lime hover:underline">
          <Plus className="h-3.5 w-3.5" /> Add calendar
        </button>
      </SidebarSection>
      <SidebarSection title="Linked items">
        <ul className="space-y-1">
          {(
            [
              ["classes", "College classes"],
              ["assignments", "Assignment deadlines"],
              ["tasks", "Tasks with due dates"],
            ] as const
          ).map(([k, label]) => (
            <li key={k}>
              <button type="button" onClick={() => toggleLinked(k)} aria-pressed={linked[k]} className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-left text-[13.5px] hover:bg-white/5">
                {linked[k] ? <Eye className="h-4 w-4 text-cal-lime" /> : <EyeOff className="h-4 w-4 text-cal-muted" />}
                <span className={linked[k] ? "" : "text-cal-muted"}>{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </SidebarSection>
    </div>
  );

  return (
    <div className="flex gap-3 text-cal-text md:h-[calc(100dvh-24px)]">
      <aside className="scrollbar-thin hidden w-[290px] shrink-0 overflow-y-auto xl:block" aria-label="Calendar sidebar">
        {sidebar}
      </aside>

      <section
        className="animate-fade-up flex min-w-0 flex-1 flex-col overflow-hidden rounded-[22px] p-3 text-black sm:p-4 md:rounded-[26px]"
        style={{ background: "linear-gradient(135deg, #e4f78c 0%, #eef6c0 22%, #dfe9f0 55%, #d8d3f3 100%)" }}
        aria-label="Calendar"
      >
        <div className="mb-3 flex items-center gap-2 sm:gap-3">
          <h1 className="min-w-0 flex-1 truncate text-[21px] font-bold tracking-tight sm:flex-none sm:text-[26px]" aria-live="polite">
            {title}
          </h1>
          <Button size="sm" variant="primary" className="!h-8 !rounded-full !px-3 !text-[12px]" onClick={() => jump(today)}>
            Today
          </Button>
          <div className="flex shrink-0">
            <button type="button" onClick={() => go(-1)} aria-label="Previous" className="press grid h-9 w-9 place-items-center rounded-full hover:bg-black/10">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next" className="press grid h-9 w-9 place-items-center rounded-full hover:bg-black/10">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <label className="relative hidden sm:block">
            <span className="sr-only">Go to date</span>
            <input
              type="date"
              value={cursor}
              onChange={(e) => e.target.value && jump(e.target.value)}
              className="h-9 w-[140px] rounded-full border border-black/10 bg-white/60 px-3 text-[13px] font-medium"
            />
          </label>
          <div className="ml-auto hidden items-center gap-2 sm:flex">
            <Button size="sm" variant="secondary" className="!bg-white/70 xl:hidden" onClick={() => setSidebarOpen(true)}>
              Calendars <ChevronDown className="h-4 w-4" />
            </Button>
            <Button
              variant="primary"
              className="!rounded-[12px] !bg-black"
              onClick={() => setForm({ open: true, defaults: { date: cursor, startMin: Math.min(23 * 60, Math.ceil((minutesOfDay(time) + 1) / 30) * 30) } })}
            >
              <Plus className="h-4 w-4" /> New event
            </Button>
          </div>
        </div>
        <div className="mb-3 flex items-center gap-2 sm:justify-end">
          <Segmented label="Calendar view" value={view} onChange={setView} options={VIEWS} className="flex-1 !bg-black/[0.08] sm:flex-none [&>button]:flex-1" />
          <Button size="icon" variant="secondary" aria-label="Calendars and filters" className="!bg-white/70 sm:hidden" onClick={() => setSidebarOpen(true)}>
            <ChevronDown className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="primary"
            aria-label="New event"
            className="!bg-black sm:hidden"
            onClick={() => setForm({ open: true, defaults: { date: cursor, startMin: Math.min(23 * 60, Math.ceil((minutesOfDay(time) + 1) / 30) * 30) } })}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="h-[calc(100dvh-235px-env(safe-area-inset-bottom))] min-h-[420px] md:h-auto md:min-h-0 md:flex-1">
          {error ? (
            <ErrorState onRetry={() => refetch()} />
          ) : view === "year" ? (
            <YearGrid year={Number(cursor.slice(0, 4))} weekStart={weekStart} today={today} counts={counts} onMonth={(m) => jump(`${m}-01`, "month")} onDay={(d) => jump(d, "day")} />
          ) : view === "month" ? (
            <MonthGrid month={monthKey(cursor)} weekStart={weekStart} today={today} byDate={byDate} onDay={(d) => jump(d, "day")} onItem={setSelectedItem} />
          ) : (
            <div className={cn("h-full min-h-0", view === "day" && "grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]")}>
              <TimeGrid
                days={days}
                byDate={byDate}
                today={today}
                nowMin={minutesOfDay(time)}
                tzLabel={tzLabel(tz)}
                selected={cursor}
                onSlot={(date, startMin) => setForm({ open: true, defaults: { date, startMin, endMin: startMin + 60 } })}
                onItem={setSelectedItem}
                onMove={moveItem}
                onDayClick={(d) => jump(d, "day")}
              />
              {view === "day" ? <DayAgenda items={byDate.get(cursor) ?? []} onItem={setSelectedItem} /> : null}
            </div>
          )}
        </div>
      </section>

      <Dialog open={sidebarOpen} onClose={() => setSidebarOpen(false)} title="Calendars" dark>
        {sidebar}
      </Dialog>
      <EventDetailsDialog
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onEdit={(ev) => {
          setSelectedItem(null);
          setForm({ open: true, event: ev });
        }}
      />
      <EventFormDialog open={form.open} event={form.event} defaults={form.defaults} onClose={() => setForm({ open: false })} />
      <CategoryDialog open={categoryDialog.open} category={categoryDialog.category} count={categories.length} onClose={() => setCategoryDialog({ open: false })} />
    </div>
  );
}

function SidebarSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[22px] bg-cal-panel p-4">
      <p className="mb-2 text-[15px] font-semibold">{title}</p>
      {children}
    </div>
  );
}

function DayAgenda({ items, onItem }: { items: CalItem[]; onItem: (i: CalItem) => void }) {
  return (
    <div className="scrollbar-thin hidden overflow-y-auto rounded-[22px] bg-white p-4 lg:block">
      <p className="eyebrow mb-3">Agenda</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Nothing scheduled. Click the grid to add an event.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.key}>
              <button type="button" onClick={() => onItem(i)} className={cn("w-full rounded-xl bg-[var(--tone-bg)] px-3 py-2.5 text-left", toneClass(i.tone))}>
                <p className={cn("text-sm font-semibold", i.status === "cancelled" && "line-through")}>{i.title}</p>
                <p className="text-[12px] text-muted">
                  {i.allDay || i.startMin === null ? "All day" : `${minutesToTime(i.startMin)} – ${minutesToTime(i.endMin ?? i.startMin)}`}
                  {i.location ? ` · ${i.location}` : ""}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CategoryDialog({ open, category, count, onClose }: { open: boolean; category?: CalendarCategory; count: number; onClose: () => void }) {
  const { insert, update, remove } = useTable<CalendarCategory>("calendar_categories", ["calendar_events"]);
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [color, setColor] = useState("lavender");
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(category?.name ?? "");
      setColor(category?.color ?? "lavender");
    }
  }, [open, category]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={category ? "Edit calendar" : "New calendar"}
      size="sm"
      footer={
        <>
          {category ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: `Delete “${category.name}”?`, message: "Events in this calendar are kept without a calendar." }))) return;
                await remove.mutateAsync(category.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            onClick={async () => {
              if (category) await update.mutateAsync({ id: category.id, name: name.trim(), color });
              else await insert.mutateAsync({ name: name.trim(), color, position: count });
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        <TonePicker value={color} onChange={setColor} />
      </div>
    </Dialog>
  );
}
