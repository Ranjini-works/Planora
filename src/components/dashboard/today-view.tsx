"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarDays, Droplets, Eye, EyeOff, GraduationCap, Hourglass, NotebookPen, Plus, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CheckSquare, DatePill, ProgressBar, ProgressRing, Skeleton } from "@/components/ui/misc";
import { useNow, useRows } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { addDays, greetingFor, minutesOfDay, minutesToTime, monthKey, zonedDayBounds } from "@/lib/calculations/dates";
import { dayState, isScheduled } from "@/lib/calculations/habits";
import { billDueDate, isBillPaidForMonth } from "@/lib/calculations/finance";
import { progressPct, waterTotal } from "@/lib/calculations/health";
import { roundPct } from "@/lib/calculations/attendance";
import { fmt, formatInstant, formatTime, plural } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn, initials } from "@/lib/utils";
import type { Assignment, Habit, JournalEntry, RecurringBill, Task } from "@/types/db";
import { useQuickAdd } from "@/components/shell/app-shell";
import { MiniMonth } from "@/components/calendar/mini-month";
import { useCalendarItems } from "@/components/calendar/use-calendar-items";
import { useTaskActions } from "@/components/tasks/use-task-actions";
import { TaskFormDialog } from "@/components/tasks/task-form";
import { HabitCard } from "@/components/routines/habit-card";
import { useHabitLogs, useHabits } from "@/components/routines/use-habits";
import { pickCurrentTerm, subjectLabel, useSubjectStats, useTermData, useTerms } from "@/components/college/use-college";
import { sessionsForDate } from "@/components/college/attendance";
import { useAddWater, useWaterLogs } from "@/components/health/health-data";
import { MOODS, moodMeta } from "@/components/journal/moods";
import { Scenery } from "./scenery";
import { DASHBOARD_WIDGETS, normaliseWidgets, type WidgetId } from "./widgets";

export function TodayView() {
  const { profile, updateProfile } = useProfile();
  const { today, tz, time, now } = useNow();
  const quickAdd = useQuickAdd();
  const [miniMonth, setMiniMonth] = useState(monthKey(today));
  const [customise, setCustomise] = useState(false);
  const widgets = normaliseWidgets(profile.dashboard_widgets);
  const show = (id: WidgetId) => widgets.includes(id);
  const order = (id: WidgetId) => widgets.indexOf(id);
  const period = greetingFor(Number(time.slice(0, 2)));

  // Data (shared cache keys with module pages so updates propagate instantly)
  const tasksQ = useRows<Task[]>(["tasks", "top"], (sb) =>
    sb.from("tasks").select("*").is("parent_id", null).neq("status", "archived").order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(2000),
  );
  const { items: todayItems, loading: calLoading } = useCalendarItems(today, today, tz, { classes: true, assignments: true, tasks: false });
  const habitsQ = useHabits();
  const habitLogs = useHabitLogs(addDays(today, -60), today);
  const billsQ = useRows<RecurringBill[]>(["recurring_bills"], (sb) => sb.from("recurring_bills").select("*").order("due_day"));
  const assignQ = useRows<Assignment[]>(["assignments", "upcoming"], (sb) =>
    sb.from("assignments").select("*").in("status", ["not_started", "in_progress"]).gte("due_at", zonedDayBounds(today, tz).start.toISOString()).order("due_at").limit(10),
  );
  const journalQ = useRows<JournalEntry[]>(["journal_entries", "day", today], (sb) => sb.from("journal_entries").select("*").eq("entry_date", today).order("created_at"));

  const tasks = useMemo(() => tasksQ.data ?? [], [tasksQ.data]);
  const open = tasks.filter((t) => t.status !== "done");
  const priorities = open
    .filter((t) => !t.waiting_on && t.status !== "waiting" && (t.due_date ? t.due_date <= addDays(today, 6) : t.priority === "high" || t.priority === "urgent"))
    .slice(0, 6);
  const doneThisWeek = tasks.filter((t) => t.status === "done" && t.due_date && t.due_date >= today && t.due_date <= addDays(today, 6)).slice(0, 3);
  const waiting = open.filter((t) => t.waiting_on || t.status === "waiting").slice(0, 5);
  const dueSoon = open.filter((t) => t.due_date && t.due_date <= addDays(today, 1)).length;

  const timed = todayItems.filter((i) => !i.allDay && i.startMin !== null && i.status !== "cancelled");
  const nowMin = minutesOfDay(time);
  const nextItem = timed.find((i) => (i.endMin ?? 0) > nowMin);

  const habits = (habitsQ.data ?? []).filter((h) => h.status === "active" && isScheduled(h, today));
  const habitsDone = habits.filter((h) => dayState(h, habitLogs.byHabit.get(h.id)?.get(today), today, today) === "done").length;

  const month = monthKey(today);
  const bills = (billsQ.data ?? []).filter((b) => b.active && !isBillPaidForMonth(b.last_paid_on, month));
  const billsSoon = bills.map((b) => ({ b, due: billDueDate(b.due_day, month) })).filter((x) => x.due >= today && x.due <= addDays(today, 7));
  const assignmentsSoon = (assignQ.data ?? []).filter((a) => a.due_at && new Date(a.due_at).getTime() - now.getTime() < 7 * 86400000);
  const deadlinesCount = billsSoon.length + assignmentsSoon.length;
  const firstDeadline = billsSoon[0]
    ? `${billsSoon[0].b.name} ${billsSoon[0].due === today ? "today" : `on ${fmt.short(billsSoon[0].due)}`}`
    : assignmentsSoon[0]
      ? `${assignmentsSoon[0].title} · ${formatInstant(assignmentsSoon[0].due_at!, tz, { weekday: "short" })}`
      : "Nothing due this week";

  const name = profile.display_name?.split(" ")[0];
  const flow: { id: WidgetId; node: React.ReactNode }[] = [
    { id: "tasks", node: <PrioritiesCard tasks={priorities} done={doneThisWeek} today={today} onAdd={() => quickAdd("task")} /> },
    { id: "habits", node: <HabitsCard habits={habits} logs={habitLogs.byHabit} today={today} done={habitsDone} loading={habitsQ.isLoading} onAdd={() => quickAdd("habit")} /> },
    { id: "waiting", node: <WaitingCard tasks={waiting} today={today} /> },
    { id: "college", node: <CollegeCard today={today} time={time} assignments={assignQ.data ?? []} tz={tz} /> },
    { id: "health", node: <WaterCard today={today} goal={profile.water_goal_ml} /> },
    { id: "mood", node: <MoodCard entries={journalQ.data ?? []} today={today} /> },
  ];

  return (
    <div className="animate-fade-up">
      {/* Hero: greeting (image 1) over a soft scene (image 5) */}
      <header className="relative mb-6 overflow-hidden rounded-[26px] border border-line">
        <Scenery period={period} className="absolute inset-0 h-full w-full" />
        <div className="relative flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <label className="relative inline-block">
              <DatePill className="bg-surface/90">
                <CalendarDays className="h-4 w-4 text-muted" /> {fmt.long(today)}
              </DatePill>
              <input type="date" aria-label="Jump to a date in the calendar" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => e.target.value && (window.location.href = `/calendar?view=day&date=${e.target.value}`)} />
            </label>
            <h1 className="mt-3 text-[34px] leading-[1.05] font-bold tracking-[-0.03em] sm:text-[48px]">
              Good {period}
              {name ? (
                <>
                  , <span className="text-lavender-strong">{name}</span>
                </>
              ) : null}
            </h1>
            <p className="mt-2 text-[14.5px] text-muted">
              {timed.length ? `${plural(timed.length, "thing")} on today's timeline` : "A clear day on the calendar"} · {habits.length ? `${habitsDone} of ${habits.length} habits done` : "no habits scheduled"}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <NextUpCard today={today} title={nextItem?.title ?? null} time={nextItem?.startMin != null ? formatTime(minutesToTime(nextItem.startMin)) : null} />
            <Button size="icon" className="!bg-surface/90" aria-label="Customise dashboard" onClick={() => setCustomise(true)}>
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {show("summary") ? (
        <section className="card-soft tone-neutral mb-6 p-4 sm:p-5" aria-labelledby="glance">
          <p id="glance" className="eyebrow mb-3">At a glance</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <GlanceCard tone="peach" label="Events today" value={calLoading ? "–" : todayItems.length} sub={nextItem ? `Next at ${formatTime(minutesToTime(nextItem.startMin!))}` : "Nothing else today"} href="/calendar?view=day" />
            <GlanceCard tone="sage" label="Open to-dos" value={tasksQ.isLoading ? "–" : open.length} sub={dueSoon ? `${dueSoon} due soon` : "None due soon"} href="/tasks" />
            <GlanceCard tone="lavender" label="Habits today" value={habitsDone} sub={`of ${habits.length} done`} href="/routines" />
            <GlanceCard tone="butter" label="Due soon" value={deadlinesCount} sub={firstDeadline} href={billsSoon.length ? "/finance?tab=bills" : "/college?tab=assignments"} />
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-6 md:grid-cols-2">
          {flow
            .filter((w) => show(w.id))
            .sort((a, b) => order(a.id) - order(b.id))
            .map((w) => (
              <div key={w.id} className="min-w-0">
                {w.node}
              </div>
            ))}
        </div>
        <aside className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          {show("calendar") ? (
            <section className="min-w-0" aria-labelledby="cal-title">
              <div className="mb-2 flex items-center justify-between">
                <h2 id="cal-title" className="text-[22px] font-bold tracking-tight">Calendar</h2>
                <Link href="/calendar" className="text-sm font-semibold text-lavender-strong underline underline-offset-4">Open</Link>
              </div>
              <div className="card p-4">
                <MiniMonth variant="light" month={miniMonth} onMonthChange={setMiniMonth} today={today} weekStart={profile.week_start} showWeekNumbers onSelect={(d) => (window.location.href = `/calendar?view=day&date=${d}`)} />
              </div>
            </section>
          ) : null}
          {show("timeline") ? (
            <section className="card-soft tone-lavender min-w-0 p-5" aria-labelledby="timeline-title">
              <div className="mb-1 flex items-center justify-between">
                <h2 id="timeline-title" className="text-[20px] font-bold tracking-tight">{fmt.long(today)}</h2>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase">Today</span>
              </div>
              <p className="eyebrow mb-4">Today&apos;s timeline</p>
              {calLoading ? <Skeleton className="h-24" /> : todayItems.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-sm text-muted">Nothing scheduled.</p>
                  <Button size="sm" className="mt-2 !bg-white/80" onClick={() => quickAdd("event")}><Plus className="h-4 w-4" /> Add event</Button>
                </div>
              ) : (
                <ol className="relative space-y-2">
                  {todayItems.map((i, idx) => {
                    const past = !i.allDay && (i.endMin ?? 0) <= nowMin;
                    const showNow = !i.allDay && idx > 0 && (todayItems[idx - 1].startMin ?? -1) <= nowMin && (i.startMin ?? 0) > nowMin;
                    return (
                      <li key={i.key}>
                        {showNow ? (
                          <div className="my-2 flex items-center gap-2 text-[11px] font-bold" aria-label={`Now ${formatTime(time)}`}>
                            <span className="w-14 text-right">{formatTime(time)}</span>
                            <span className="h-px flex-1 border-t border-dashed border-ink/40" />
                          </div>
                        ) : null}
                        <Link href={i.href ?? `/calendar?view=day&date=${today}&event=${i.id}`} className="flex items-start gap-3">
                          <span className="w-14 shrink-0 pt-2.5 text-right text-[12px] font-semibold text-muted">{i.allDay || i.startMin === null ? "All day" : formatTime(minutesToTime(i.startMin))}</span>
                          <span className={cn("flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-white/80 px-3 py-2.5 transition-shadow hover:shadow-card", past && "opacity-55", i.status === "cancelled" && "line-through")}>
                            <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--tone-bg)] text-[11px] font-bold text-[var(--tone-ink)]", toneClass(i.tone))}>{initials(i.title.replace(/^Due: /, ""))}</span>
                            <span className="min-w-0">
                              <span className="block truncate text-[14px] font-semibold">{i.title}</span>
                              <span className="block truncate text-[12px] text-muted">
                                {i.allDay || i.startMin === null ? (i.kind === "assignment" ? "Deadline" : "All day") : `${formatTime(minutesToTime(i.startMin))} to ${formatTime(minutesToTime(i.endMin ?? i.startMin))}`}
                                {i.location ? ` · ${i.location}` : ""}
                              </span>
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ) : null}
        </aside>
      </div>

      <CustomiseDialog open={customise} onClose={() => setCustomise(false)} widgets={widgets} onSave={(w) => updateProfile({ dashboard_widgets: w })} />
    </div>
  );
}

function GlanceCard({ tone, label, value, sub, href }: { tone: string; label: string; value: React.ReactNode; sub: string; href: string }) {
  return (
    <Link href={href} className={cn("card-soft lift block bg-white/60 px-4 py-3.5", toneClass(tone))}>
      <p className="eyebrow !text-[10.5px]">{label}</p>
      <p className="mt-1 text-[26px] leading-none font-bold tracking-tight sm:text-[32px]">{value}</p>
      <p className="mt-2 truncate text-[13px] text-muted">{sub}</p>
    </Link>
  );
}

function PrioritiesCard({ tasks, done, today, onAdd }: { tasks: Task[]; done: Task[]; today: string; onAdd: () => void }) {
  const { toggle } = useTaskActions();
  const [editing, setEditing] = useState<Task | null>(null);
  const rows = [...tasks, ...done];
  return (
    <section className="card-soft tone-lavender h-full p-5" aria-labelledby="week-title">
      <div className="mb-1 flex items-center justify-between">
        <h2 id="week-title" className="text-[22px] font-bold tracking-tight">This week</h2>
        <Button size="sm" variant="primary" onClick={onAdd}><Plus className="h-4 w-4" /> Task</Button>
      </div>
      <p className="eyebrow mb-3">Priorities</p>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white/60 px-4 py-6 text-center text-sm text-muted">No priorities this week. Add a task with a due date to see it here.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((t) => {
            const overdue = t.status !== "done" && t.due_date && t.due_date < today;
            return (
              <li key={t.id} className="flex items-center gap-3 rounded-[14px] border-l-[3px] border-l-[#cdb8c8] bg-white px-4 py-3">
                <CheckSquare checked={t.status === "done"} onToggle={() => toggle(t)} label={`${t.status === "done" ? "Reopen" : "Complete"} ${t.title}`} />
                <button type="button" onClick={() => setEditing(t)} className="min-w-0 flex-1 text-left">
                  <span className={cn("block truncate text-[15px]", t.status === "done" && "text-muted line-through")}>{t.title}</span>
                  {t.due_date ? <span className={cn("text-[12px] text-muted", overdue && "font-semibold text-danger")}>{overdue ? "Overdue · " : ""}{t.due_date === today ? "Today" : fmt.short(t.due_date)}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/tasks" className="mt-3 inline-block text-[13px] font-semibold text-lavender-strong underline underline-offset-4">All tasks</Link>
      <TaskFormDialog open={!!editing} task={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function WaitingCard({ tasks, today }: { tasks: Task[]; today: string }) {
  const [editing, setEditing] = useState<Task | null>(null);
  return (
    <section className="card-soft tone-lavender h-full p-5" aria-labelledby="waiting-title">
      <p id="waiting-title" className="eyebrow mb-3 flex items-center gap-1.5"><Hourglass className="h-3.5 w-3.5" /> Waiting on others</p>
      {tasks.length === 0 ? <p className="text-sm text-muted">Nothing pending from anyone. Add a person or company to a task’s “Waiting on” field.</p> : (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setEditing(t)} className="w-full rounded-[14px] border-l-[3px] border-l-[#cdb8c8] bg-white px-4 py-3 text-left">
                <span className="block font-semibold">{t.waiting_on ?? "Someone"}</span>
                <span className="block truncate text-[13px] text-muted">{t.title}{t.follow_up_date ? ` · follow up ${t.follow_up_date <= today ? "now" : fmt.short(t.follow_up_date)}` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <TaskFormDialog open={!!editing} task={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

function HabitsCard({ habits, logs, today, done, loading, onAdd }: { habits: Habit[]; logs: ReturnType<typeof useHabitLogs>["byHabit"]; today: string; done: number; loading: boolean; onAdd: () => void }) {
  return (
    <section className="card-soft tone-peach h-full p-5" aria-labelledby="habits-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="habits-title" className="text-[19px] font-bold tracking-tight">Routines and habits</h2>
        <Button size="sm" variant="primary" onClick={onAdd}>Add a habit</Button>
      </div>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold whitespace-nowrap">{done} of {habits.length} done today</span>
        <ProgressBar value={habits.length ? (done / habits.length) * 100 : 0} tone="sage" label="Habits done today" />
      </div>
      {loading ? <Skeleton className="h-32" /> : habits.length === 0 ? (
        <p className="rounded-2xl bg-white/60 px-4 py-6 text-center text-sm text-muted">No habits scheduled today. <Link href="/routines" className="font-semibold underline">Set up routines</Link></p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {habits.slice(0, 6).map((h) => <HabitCard key={h.id} habit={h} logs={logs.get(h.id)} today={today} />)}
        </div>
      )}
    </section>
  );
}

function CollegeCard({ today, time, assignments, tz }: { today: string; time: string; assignments: Assignment[]; tz: string }) {
  const termsQ = useTerms();
  const term = pickCurrentTerm(termsQ.data ?? [], today);
  const { subjects, slots, attendance } = useTermData(term?.id);
  const { perSubject, overall } = useSubjectStats(subjects, attendance);
  const byId = new Map(subjects.map((s) => [s.id, s]));
  const todays = sessionsForDate(slots, term, today);
  const next = todays.find((s) => s.end_time.slice(0, 5) > time);
  const unmarked = todays.filter((s) => s.start_time.slice(0, 5) <= time && !attendance.some((r) => r.subject_id === s.subject_id && r.session_date === today && r.start_time.slice(0, 5) === s.start_time.slice(0, 5))).length;
  const below = perSubject.filter((p) => p.below);
  const nearest = assignments[0];

  return (
    <section className="card h-full p-5" aria-labelledby="college-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="college-title" className="flex items-center gap-2 text-[19px] font-bold tracking-tight"><GraduationCap className="h-5 w-5 text-sky-strong" /> College</h2>
        <Link href="/college" className="text-[13px] font-semibold text-lavender-strong underline underline-offset-4">Open</Link>
      </div>
      {!term ? <p className="text-sm text-muted">Set up your term and timetable to see classes and attendance here. <Link href="/college" className="font-semibold underline">Get started</Link></p> : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-sky/70 px-4 py-3">
            <p className="text-[12px] text-muted">Next class</p>
            <p className="font-semibold">{next ? `${subjectLabel(byId.get(next.subject_id))} · ${formatTime(next.start_time)}` : todays.length ? "Done for today" : "No classes today"}</p>
            {next?.room ? <p className="text-[12.5px] text-muted">{next.room}</p> : null}
          </div>
          <div className="flex items-center gap-3">
            <ProgressRing value={overall.percentage ?? 0} size={56} stroke={6} tone={below.length ? "rose" : "sage"} label={`Overall attendance ${roundPct(overall.percentage)}`}>
              <span className="text-[11px] font-bold">{overall.percentage === null ? "–" : `${Math.round(overall.percentage)}%`}</span>
            </ProgressRing>
            <div className="text-sm">
              <p className="font-semibold">Attendance</p>
              <p className="text-[12.5px] text-muted">{below.length ? `${below.length} below target: ${below.map((b) => b.subject.code || b.subject.name).join(", ")}` : "All subjects on track"}</p>
            </div>
          </div>
          {unmarked ? <Link href="/college" className="block rounded-xl bg-butter px-3 py-2 text-[13px] font-semibold">Mark attendance for {plural(unmarked, "class", "classes")} today →</Link> : null}
          <div className="border-t border-line pt-3 text-sm">
            <p className="text-[12px] text-muted">Nearest deadline</p>
            {nearest ? (
              <Link href={`/college?tab=assignments&assignment=${nearest.id}`} className="font-semibold hover:underline">{nearest.title} · {formatInstant(nearest.due_at!, tz, { weekday: "short", day: "numeric", month: "short" })}</Link>
            ) : <p className="text-muted">No upcoming assignments</p>}
          </div>
        </div>
      )}
    </section>
  );
}

function WaterCard({ today, goal }: { today: string; goal: number }) {
  const q = useWaterLogs(today, today);
  const addWater = useAddWater();
  const total = waterTotal(q.data ?? [], today);
  return (
    <section className="card-soft tone-blue h-full p-5" aria-labelledby="water-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="water-title" className="flex items-center gap-2 text-[19px] font-bold tracking-tight"><Droplets className="h-5 w-5 text-sky-strong" /> Water</h2>
        <Link href="/health" className="text-[13px] font-semibold text-sky-strong underline underline-offset-4">Health</Link>
      </div>
      <div className="flex items-center gap-4">
        <ProgressRing value={progressPct(total, goal)} size={84} stroke={8} tone="blue" label={`${total} of ${goal} ml`}>
          <span className="text-[13px] font-bold">{Math.round(progressPct(total, goal))}%</span>
        </ProgressRing>
        <div>
          <p className="text-[22px] font-bold">{total} <span className="text-sm font-medium text-muted">/ {goal} ml</span></p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[250, 500].map((ml) => <Button key={ml} size="sm" className="!bg-white/80" onClick={() => addWater(ml, today)}>+{ml} ml</Button>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function MoodCard({ entries, today }: { entries: JournalEntry[]; today: string }) {
  const mood = entries.find((e) => e.mood)?.mood;
  const meta = moodMeta(mood);
  return (
    <section className="card h-full p-5" aria-labelledby="mood-title">
      <h2 id="mood-title" className="mb-1 flex items-center gap-2 text-[19px] font-bold tracking-tight"><NotebookPen className="h-5 w-5 text-lavender-strong" /> How are you today?</h2>
      {meta ? (
        <p className="mb-3 text-sm text-muted">You noted feeling <strong className="text-ink">{meta.emoji} {meta.label.toLowerCase()}</strong>.</p>
      ) : (
        <p className="mb-3 text-sm text-muted">A quick check-in opens today&apos;s journal page.</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {MOODS.slice(0, 7).map((m) => (
          <Link key={m.value} href={`/journal?date=${today}`} aria-label={`Feeling ${m.label}, open journal`} className={cn("grid h-10 w-10 place-items-center rounded-full border text-lg transition-transform hover:scale-110", mood === m.value ? "border-lavender-strong bg-lavender" : "border-line bg-white")}>
            {m.emoji}
          </Link>
        ))}
      </div>
      <Link href={`/journal?date=${today}`} className="mt-3 inline-block text-[13px] font-semibold text-lavender-strong underline underline-offset-4">{entries.length ? "Continue today's entry" : "Write today's entry"}</Link>
    </section>
  );
}

/** Image 1 "Next nudge / Check in" card: the next thing on today's timeline plus a quick check-in. */
function NextUpCard({ title, time, today }: { title: string | null; time: string | null; today: string }) {
  return (
    <div className="card-soft tone-peach flex max-w-full items-center gap-4 bg-[var(--tone-bg)]/95 px-4 py-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/70 text-peach-strong">
        <CalendarDays className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold">{title ? `Next: ${title}${time ? ` · ${time}` : ""}` : "Nothing else scheduled today"}</p>
        <Link href={`/journal?date=${today}`} className="press mt-1.5 inline-flex rounded-full bg-[#2f5a3a] px-3.5 py-1 text-[12.5px] font-semibold text-white hover:bg-[#264b30]">
          Check in
        </Link>
      </div>
    </div>
  );
}

function CustomiseDialog({ open, onClose, widgets, onSave }: { open: boolean; onClose: () => void; widgets: WidgetId[]; onSave: (w: WidgetId[]) => Promise<unknown> }) {
  const [list, setList] = useState<{ id: WidgetId; on: boolean }[]>([]);
  const [prevOpen, setPrevOpen] = useState(false);
  if (open && !prevOpen) {
    setPrevOpen(true);
    const ordered = [...widgets, ...DASHBOARD_WIDGETS.map((w) => w.id).filter((id) => !widgets.includes(id))];
    setList(ordered.map((id) => ({ id, on: widgets.includes(id) })));
  }
  if (!open && prevOpen) setPrevOpen(false);
  const move = (i: number, d: -1 | 1) => setList((l) => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const next = [...l];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  return (
    <Dialog open={open} onClose={onClose} title="Customise Today" description="Show, hide and reorder the cards on your dashboard."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={async () => { await onSave(list.filter((x) => x.on).map((x) => x.id)); onClose(); }}>Save</Button></>}>
      <ul className="space-y-1.5">
        {list.map((w, i) => (
          <li key={w.id} className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
            <button type="button" onClick={() => setList((l) => l.map((x) => (x.id === w.id ? { ...x, on: !x.on } : x)))} aria-pressed={w.on} className="flex flex-1 items-center gap-2 text-left text-sm font-semibold">
              {w.on ? <Eye className="h-4 w-4 text-sage-strong" /> : <EyeOff className="h-4 w-4 text-muted" />}
              <span className={w.on ? "" : "text-muted"}>{DASHBOARD_WIDGETS.find((x) => x.id === w.id)?.label}</span>
            </button>
            <Button size="icon-sm" variant="ghost" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="h-4 w-4" /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === list.length - 1}><ArrowDown className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
