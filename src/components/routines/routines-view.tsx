"use client";

import { useMemo, useState } from "react";
import { Archive, ChevronLeft, ChevronRight, Flame, Pause, Pencil, Plus, Repeat, Trophy } from "lucide-react";
import { PageHeader, EmptyState, LoadingCards, Segmented, ErrorState, ProgressBar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { addDays, eachDay, minKey, monthKey, monthRange, shiftMonth, startOfWeek, weekdayOf, type DateKey } from "@/lib/calculations/dates";
import { bestStreak, completionRate, currentStreak, dayState, isScheduled } from "@/lib/calculations/habits";
import { fmt, WEEKDAY_LETTER } from "@/lib/format";
import { habitIcon } from "@/config/habit-icons";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import { roundPct } from "@/lib/calculations/attendance";
import type { Habit, HabitLog } from "@/types/db";
import { HabitCard, HabitDayDialog } from "./habit-card";
import { HabitFormDialog } from "./habit-form";
import { useHabitLogActions, useHabitLogs, useHabits } from "./use-habits";

export function RoutinesView() {
  const { today } = useNow();
  const { profile } = useProfile();
  const [month, setMonth] = useState(monthKey(today));
  const [filter, setFilter] = useState<"all" | "todo" | "done">("all");
  const [form, setForm] = useState<{ open: boolean; habit?: Habit | null }>({ open: false });
  const [cell, setCell] = useState<{ habit: Habit; date: DateKey } | null>(null);
  const { toggle } = useHabitLogActions();

  const habitsQ = useHabits(true);
  const { start: mStart, end: mEnd } = monthRange(month);
  const logsFrom = minKey(mStart, addDays(today, -400));
  const logsTo = mEnd > today ? mEnd : today;
  const logsQ = useHabitLogs(logsFrom, logsTo);

  const all = useMemo(() => habitsQ.data ?? [], [habitsQ.data]);
  const active = all.filter((h) => h.status === "active");
  const inactive = all.filter((h) => h.status !== "active");
  const scheduledToday = active.filter((h) => isScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => dayState(h, logsQ.byHabit.get(h.id)?.get(today), today, today) === "done");
  const visibleToday = scheduledToday.filter((h) => {
    const done = doneToday.includes(h);
    return filter === "all" || (filter === "done" ? done : !done);
  });
  const notToday = active.filter((h) => !isScheduled(h, today));
  const days = eachDay(mStart, mEnd);
  const weekFrom = startOfWeek(today, profile.week_start);

  if (habitsQ.error) return <ErrorState onRetry={() => habitsQ.refetch()} />;

  return (
    <div>
      <PageHeader
        title="Routines"
        description="Tick off your daily habits, backfill missed days and see your month at a glance."
        actions={
          <Button variant="primary" onClick={() => setForm({ open: true })}>
            <Plus className="h-4 w-4" /> New habit
          </Button>
        }
      />

      {habitsQ.isLoading ? (
        <LoadingCards count={3} className="sm:grid-cols-3" />
      ) : all.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Repeat}
            tone="sage"
            title="Create your first habit"
            description="Study, gym, walk, read, anything you want to do regularly. Choose which days it is scheduled on, and Bloom tracks streaks for you."
            action={
              <Button variant="primary" onClick={() => setForm({ open: true })}>
                <Plus className="h-4 w-4" /> New habit
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="today-habits">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="today-habits" className="text-[20px] font-bold tracking-tight">
                  Today&apos;s habits
                </h2>
                <p className="text-sm text-muted">
                  {doneToday.length} of {scheduledToday.length} done · {fmt.long(today)}
                </p>
              </div>
              <Segmented
                label="Filter habits"
                size="sm"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All" },
                  { value: "todo", label: "To do" },
                  { value: "done", label: "Done" },
                ]}
              />
            </div>
            <ProgressBar value={scheduledToday.length ? (doneToday.length / scheduledToday.length) * 100 : 0} className="mb-4" label="Today's habit progress" />
            {visibleToday.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visibleToday.map((h) => (
                  <HabitCard key={h.id} habit={h} logs={logsQ.byHabit.get(h.id)} today={today} />
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-muted">
                {scheduledToday.length === 0 ? "No habits are scheduled for today." : filter === "done" ? "Nothing ticked off yet." : "Everything is done for today. Lovely."}
              </p>
            )}
            {notToday.length ? (
              <p className="mt-4 text-[13px] text-muted">Not scheduled today: {notToday.map((h) => h.name).join(", ")}</p>
            ) : null}
          </section>

          <section className="card p-0" aria-labelledby="month-tracker">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
              <h2 id="month-tracker" className="text-[20px] font-bold tracking-tight">
                Monthly tracker
              </h2>
              <div className="flex items-center gap-1">
                <Button size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="min-w-[140px] rounded-full bg-lavender px-3 py-1 text-center text-sm font-semibold">{fmt.monthYear(mStart)}</span>
                <Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                {month !== monthKey(today) ? (
                  <Button size="sm" variant="ghost" onClick={() => setMonth(monthKey(today))}>
                    This month
                  </Button>
                ) : null}
              </div>
            </div>
            <p className="px-5 pt-1 text-[12.5px] text-muted">
              Tap a day to mark or backfill it. Future days and unscheduled days never count as missed.
            </p>
            <div className="scrollbar-thin mt-3 overflow-x-auto pb-4">
              <table className="w-max min-w-full border-separate border-spacing-0 text-center text-[12px]">
                <thead>
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 min-w-[150px] bg-surface px-5 py-2 text-left text-[12px] font-semibold text-muted">
                      Habit
                    </th>
                    {days.map((d) => (
                      <th key={d} scope="col" className={cn("w-8 px-0.5 py-1 font-medium", d === today ? "text-lavender-strong" : "text-muted")}>
                        <span className="block text-[10px]">{WEEKDAY_LETTER[weekdayOf(d)]}</span>
                        <span className={cn("mx-auto grid h-6 w-6 place-items-center rounded-full", d === today && "bg-lavender-strong font-bold text-white")}>{Number(d.slice(8))}</span>
                      </th>
                    ))}
                    <th scope="col" className="px-3 text-[11px] font-semibold text-muted">
                      Streak
                    </th>
                    <th scope="col" className="pr-5 pl-2 text-[11px] font-semibold text-muted">
                      Month
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {active.map((h) => {
                    const logs = logsQ.byHabit.get(h.id) ?? new Map<string, HabitLog>();
                    const rate = completionRate(h, logs, mStart, mEnd, today);
                    const Icon = habitIcon(h.icon);
                    return (
                      <tr key={h.id} className={toneClass(h.color)}>
                        <th scope="row" className="sticky left-0 z-10 bg-surface px-5 py-1 text-left font-semibold">
                          <button type="button" onClick={() => setForm({ open: true, habit: h })} className="flex items-center gap-2 text-[13.5px] hover:underline">
                            <Icon className="h-4 w-4 text-[var(--tone-ink)]" />
                            <span className="max-w-[120px] truncate">{h.name}</span>
                          </button>
                        </th>
                        {days.map((d) => {
                          const log = logs.get(d);
                          const st = dayState(h, log, d, today);
                          const future = d > today;
                          const label = `${h.name}, ${fmt.long(d)}: ${st === "done" ? "done" : st === "missed" ? "missed" : st === "partial" ? "partly done" : st === "pending" ? "not done yet" : st === "future" ? "upcoming" : "not scheduled"}`;
                          return (
                            <td key={d} className="px-0.5 py-1">
                              <button
                                type="button"
                                disabled={future || d < h.start_date}
                                aria-label={label}
                                title={label}
                                onClick={() => (h.target_type === "quantity" ? setCell({ habit: h, date: d }) : toggle(h, d, log))}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  setCell({ habit: h, date: d });
                                }}
                                className={cn(
                                  "mx-auto grid h-7 w-7 place-items-center rounded-lg transition-transform hover:scale-110 disabled:cursor-default disabled:hover:scale-100",
                                  st === "done" && "bg-[var(--tone-ink)] text-white",
                                  st === "partial" && "bg-[var(--tone-bg)] ring-1 ring-[var(--tone-ink)]",
                                  st === "missed" && "bg-black/[0.04]",
                                  st === "pending" && "ring-2 ring-[var(--tone-ink)]/50 ring-inset",
                                  st === "future" && "bg-black/[0.02]",
                                  st === "unscheduled" && "",
                                )}
                              >
                                {st === "done" ? "✓" : st === "missed" ? <span className="h-1 w-2 rounded-full bg-danger/40" /> : st === "unscheduled" ? <span className="h-1 w-1 rounded-full bg-black/15" /> : log?.note ? "•" : ""}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-3 font-semibold">{currentStreak(h, logs, today)}</td>
                        <td className="pr-5 pl-2 font-semibold">{roundPct(rate.percentage, 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4 border-t border-line px-5 py-3 text-[12px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sage-strong" /> Done</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-sage ring-1 ring-sage-strong" /> Partly</span>
              <span className="flex items-center gap-1.5"><span className="h-1 w-2 rounded-full bg-danger/40" /> Missed</span>
              <span className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-black/25" /> Not scheduled</span>
              <span>Right-click or use the habit card to add a note.</span>
            </div>
          </section>

          <section aria-labelledby="habit-stats">
            <h2 id="habit-stats" className="mb-3 text-[20px] font-bold tracking-tight">
              Progress
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {active.map((h) => {
                const logs = logsQ.byHabit.get(h.id) ?? new Map<string, HabitLog>();
                const week = completionRate(h, logs, weekFrom, addDays(weekFrom, 6), today);
                const monthRate = completionRate(h, logs, `${monthKey(today)}-01`, monthRange(monthKey(today)).end, today);
                const weekScheduled = eachDay(weekFrom, addDays(weekFrom, 6)).filter((d) => isScheduled(h, d)).length;
                const Icon = habitIcon(h.icon);
                return (
                  <div key={h.id} className={cn("card p-4", toneClass(h.color))}>
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--tone-bg)] text-[var(--tone-ink)]">
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <p className="flex-1 truncate font-semibold">{h.name}</p>
                      <button type="button" aria-label={`Edit ${h.name}`} onClick={() => setForm({ open: true, habit: h })} className="rounded-lg p-1.5 text-muted hover:bg-black/5">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="flex items-center gap-1 text-[12px] text-muted"><Flame className="h-3.5 w-3.5" /> Current streak</dt>
                        <dd className="text-[22px] font-bold">{currentStreak(h, logs, today)}</dd>
                      </div>
                      <div>
                        <dt className="flex items-center gap-1 text-[12px] text-muted"><Trophy className="h-3.5 w-3.5" /> Best streak</dt>
                        <dd className="text-[22px] font-bold">{bestStreak(h, logs, today)}</dd>
                      </div>
                      <div>
                        <dt className="text-[12px] text-muted">This week</dt>
                        <dd className="font-semibold">{week.done} of {weekScheduled} days</dd>
                      </div>
                      <div>
                        <dt className="text-[12px] text-muted">This month</dt>
                        <dd className="font-semibold">{roundPct(monthRate.percentage, 0)}</dd>
                      </div>
                    </dl>
                    <ProgressBar value={monthRate.percentage ?? 0} tone={h.color} className="mt-3" label={`${h.name} monthly completion`} />
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[12.5px] text-muted">
              Streaks count consecutive scheduled days that were completed. Unscheduled days are skipped, and today only counts once it is done.
            </p>
          </section>

          {inactive.length ? (
            <section className="card p-5">
              <h2 className="text-emph mb-3">Paused and archived</h2>
              <ul className="divide-y divide-line">
                {inactive.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 py-2.5">
                    {h.status === "paused" ? <Pause className="h-4 w-4 text-muted" /> : <Archive className="h-4 w-4 text-muted" />}
                    <span className="flex-1">{h.name}</span>
                    <span className="text-[12px] text-muted capitalize">{h.status}</span>
                    <Button size="sm" onClick={() => setForm({ open: true, habit: h })}>
                      Edit
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}

      <HabitFormDialog open={form.open} habit={form.habit} count={all.length} onClose={() => setForm({ open: false })} />
      {cell ? (
        <HabitDayDialog open={!!cell} onClose={() => setCell(null)} habit={cell.habit} date={cell.date} log={logsQ.byHabit.get(cell.habit.id)?.get(cell.date)} />
      ) : null}
    </div>
  );
}
