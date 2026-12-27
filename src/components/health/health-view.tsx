"use client";

import { useEffect, useMemo, useState } from "react";
import { Dumbbell, Footprints, Moon, Settings2, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, TextField } from "@/components/ui/field";
import { ProgressRing, Segmented } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { addDays, eachDay, monthKey, monthRange, shiftMonth, startOfWeek, zonedToInstant, type DateKey } from "@/lib/calculations/dates";
import { formatDuration, progressPct, sleepDurationMinutes, waterTotal } from "@/lib/calculations/health";
import { fmt, formatInstant, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SleepLog, StepLog, WorkoutLog, WorkoutType } from "@/types/db";
import { useAddWater, useWaterLogs } from "./health-data";

const glass = "rounded-[24px] border border-white/70 bg-white/60 p-5 shadow-[0_8px_30px_-18px_rgba(40,60,80,0.35)] backdrop-blur-sm";

export function HealthView() {
  const { today, tz } = useNow();
  const { profile, updateProfile } = useProfile();
  const weekFrom = startOfWeek(today, profile.week_start);
  const weekDays = eachDay(weekFrom, addDays(weekFrom, 6));
  const [month, setMonth] = useState(monthKey(today));
  const { start: mStart, end: mEnd } = monthRange(month);
  const from = mStart < weekFrom ? mStart : weekFrom;
  const to = mEnd > addDays(weekFrom, 6) ? mEnd : addDays(weekFrom, 6);

  const waterQ = useWaterLogs(from, to);
  const sleepQ = useRows<SleepLog[]>(["sleep_logs", from, to], (sb) => sb.from("sleep_logs").select("*").gte("sleep_date", from).lte("sleep_date", to).order("sleep_date"));
  const workoutsQ = useRows<WorkoutLog[]>(["workout_logs", from, to], (sb) => sb.from("workout_logs").select("*").gte("performed_on", from).lte("performed_on", to).order("performed_on", { ascending: false }));
  const stepsQ = useRows<StepLog[]>(["step_logs", from, to], (sb) => sb.from("step_logs").select("*").gte("log_date", from).lte("log_date", to));
  const typesQ = useRows<WorkoutType[]>(["workout_types"], (sb) => sb.from("workout_types").select("*").order("position"));

  const water = waterQ.data ?? [];
  const sleep = sleepQ.data ?? [];
  const workouts = workoutsQ.data ?? [];
  const steps = stepsQ.data ?? [];
  const [goalsOpen, setGoalsOpen] = useState(false);

  const workoutsThisWeek = workouts.filter((w) => w.performed_on >= weekFrom && w.performed_on <= addDays(weekFrom, 6));

  return (
    <div className="-mx-4 -my-4 min-h-full px-4 py-5 sm:-mx-6 sm:px-6 md:-my-6 md:py-7 lg:-mx-8 lg:-my-7 lg:px-8" style={{ background: "var(--bloom-health-bg)" }}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.16em] text-muted uppercase">{fmt.long(today)}</p>
          <h1 className="text-[34px] font-bold tracking-tight sm:text-[40px]">Health</h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="font-mono text-[22px] font-semibold tracking-tight sm:text-[28px]" aria-label={`${workoutsThisWeek.length} of ${profile.workout_goal_per_week} workouts this week`}>
            {workoutsThisWeek.length}/{profile.workout_goal_per_week} workouts
          </p>
          <Button size="icon" aria-label="Health goals" onClick={() => setGoalsOpen(true)}>
            <Settings2 className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        <WaterCard className="lg:col-span-4" logs={water} today={today} goal={profile.water_goal_ml} />
        <SleepCard className="lg:col-span-4" logs={sleep} today={today} tz={tz} goalMin={profile.sleep_goal_min} />
        <WeekChart className="lg:col-span-4" days={weekDays} water={water} sleep={sleep} waterGoal={profile.water_goal_ml} sleepGoal={profile.sleep_goal_min} />
        <StepsCard className="lg:col-span-4" logs={steps} today={today} goal={profile.steps_goal} />
        <WorkoutsCard className="lg:col-span-8" types={typesQ.data ?? []} workouts={workouts} weekCount={workoutsThisWeek.length} goal={profile.workout_goal_per_week} today={today} />
      </div>

      <MonthSummary month={month} onMonth={setMonth} water={water} sleep={sleep} workouts={workouts} steps={steps} waterGoal={profile.water_goal_ml} today={today} />
      <p className="mt-6 text-center text-[12px] text-muted">Planora is a personal wellness log, not medical advice. Steps are entered manually.</p>

      <GoalsDialog open={goalsOpen} onClose={() => setGoalsOpen(false)} onSave={updateProfile} />
    </div>
  );
}

function WaterCard({ logs, today, goal, className }: { logs: { id: string; amount_ml: number; log_date: string; logged_at: string }[]; today: DateKey; goal: number; className?: string }) {
  const addWater = useAddWater();
  const { remove } = useTable<{ id: string }>("water_logs");
  const [custom, setCustom] = useState("");
  const total = waterTotal(logs, today);
  const pct = progressPct(total, goal);
  const todays = logs.filter((l) => l.log_date === today);
  const last = todays[todays.length - 1];
  const glasses = Math.round(total / 250);
  return (
    <section className={cn(glass, "bg-gradient-to-br from-[#e3f0f6]/90 to-white/60", className)} aria-labelledby="water-title">
      <div className="flex items-start justify-between">
        <h2 id="water-title" className="text-[19px] font-bold">Water</h2>
        <span className="text-[12px] text-muted">tap to add</span>
      </div>
      <div className="mt-3 flex items-center gap-5">
        <div className="relative h-[120px] w-[84px] shrink-0 overflow-hidden rounded-b-[22px] rounded-t-[8px] border-2 border-sky-strong/30 bg-white/70" role="img" aria-label={`${Math.round(pct)}% of daily water goal`}>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#7fb8d4] to-[#b9dcec] transition-[height] duration-700 ease-out" style={{ height: `${pct}%` }} />
        </div>
        <div>
          <p className="text-[34px] leading-none font-bold">{glasses}</p>
          <p className="text-[13px] text-muted">of {Math.round(goal / 250)} glasses</p>
          <p className="mt-2 text-sm font-semibold">
            {total} / {goal} ml
          </p>
          {last ? (
            <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={() => remove.mutate(last.id)}>
              <Undo2 className="h-3.5 w-3.5" /> Undo {last.amount_ml} ml
            </Button>
          ) : null}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {[150, 250, 500].map((ml) => (
          <Button key={ml} size="sm" className="!bg-white/80" onClick={() => addWater(ml, today)}>
            +{ml} ml
          </Button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(custom);
          if (n > 0) {
            addWater(n, today);
            setCustom("");
          }
        }}
      >
        <Input type="number" min={1} max={5000} placeholder="Custom ml" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom water amount in ml" className="!min-h-9 !py-1 text-sm" />
        <Button size="sm" type="submit" variant="primary">
          Add
        </Button>
      </form>
    </section>
  );
}

function SleepCard({ logs, today, tz, goalMin, className }: { logs: SleepLog[]; today: DateKey; tz: string; goalMin: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const last = [...logs].sort((a, b) => b.sleep_date.localeCompare(a.sleep_date))[0];
  const todayLog = logs.find((l) => l.sleep_date === today);
  const mins = todayLog?.duration_min ?? 0;
  const pct = progressPct(mins, goalMin);
  // Half-circle gauge
  const r = 70;
  const c = Math.PI * r;
  return (
    <section className={cn(glass, "bg-gradient-to-br from-[#e9e3f4]/90 to-white/60", className)} aria-labelledby="sleep-title">
      <div className="flex items-start justify-between">
        <h2 id="sleep-title" className="text-[19px] font-bold">Sleep</h2>
        <Button size="sm" className="!bg-white/80" onClick={() => setOpen(true)}>
          {todayLog ? "Edit" : "Log sleep"}
        </Button>
      </div>
      <div className="mt-2 flex justify-center">
        <svg viewBox="0 0 160 90" className="w-[200px]" role="img" aria-label={`Slept ${formatDuration(mins)} of ${formatDuration(goalMin)} goal`}>
          <path d="M10 80 A70 70 0 0 1 150 80" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="12" strokeLinecap="round" />
          <path d="M10 80 A70 70 0 0 1 150 80" fill="none" stroke="#8c7bc4" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} className="transition-[stroke-dashoffset] duration-700" />
          <Moon x="68" y="40" width="24" height="24" className="text-[#8c7bc4]" />
        </svg>
      </div>
      <p className="text-center">
        <span className="text-[30px] font-bold">{todayLog ? formatDuration(mins) : "—"}</span>
        <span className="ml-1 text-sm text-muted">· goal {formatDuration(goalMin)}</span>
      </p>
      <p className="mt-1 text-center text-[12.5px] text-muted">
        {todayLog
          ? `${formatInstant(todayLog.bedtime, tz, { hour: "numeric", minute: "2-digit" })} → ${formatInstant(todayLog.wake_time, tz, { hour: "numeric", minute: "2-digit" })}`
          : last
            ? `Last logged ${fmt.short(last.sleep_date)}: ${formatDuration(last.duration_min)}`
            : "Log last night's sleep when you wake up."}
      </p>
      <SleepDialog open={open} onClose={() => setOpen(false)} log={todayLog} date={today} tz={tz} />
    </section>
  );
}

function SleepDialog({ open, onClose, log, date, tz }: { open: boolean; onClose: () => void; log?: SleepLog; date: DateKey; tz: string }) {
  const { upsert, remove } = useTable<SleepLog>("sleep_logs");
  const confirm = useConfirm();
  const [d, setD] = useState({ date, bed: "23:00", wake: "07:00", quality: "", note: "", override: "" });
  useEffect(() => {
    if (!open) return;
    const fmtTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD({
      date: log?.sleep_date ?? date,
      bed: log ? fmtTime(log.bedtime) : "23:00",
      wake: log ? fmtTime(log.wake_time) : "07:00",
      quality: log?.quality ? String(log.quality) : "",
      note: log?.note ?? "",
      override: "",
    });
  }, [open, log, date, tz]);
  const computed = sleepDurationMinutes(d.bed, d.wake);
  const duration = d.override ? Math.round(Number(d.override) * 60) : computed;

  async function save() {
    // Sleep date = the morning you woke up. Bedtime is the previous evening when later than wake time.
    const wakeAt = zonedToInstant(d.date, d.wake, tz);
    const bedDate = d.bed > d.wake ? addDays(d.date, -1) : d.date;
    const bedAt = zonedToInstant(bedDate, d.bed, tz);
    await upsert.mutateAsync({
      values: { sleep_date: d.date, bedtime: bedAt.toISOString(), wake_time: wakeAt.toISOString(), duration_min: Math.max(0, Math.min(1440, duration)), quality: d.quality ? Number(d.quality) : null, note: d.note.trim() || null },
      onConflict: "user_id,sleep_date",
    });
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Log sleep"
      size="sm"
      footer={
        <>
          {log ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: "Delete this sleep log?" })) { await remove.mutateAsync(log.id); onClose(); } }}>
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} loading={upsert.isPending}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Morning of" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Bedtime" type="time" value={d.bed} onChange={(e) => setD({ ...d, bed: e.target.value })} />
          <TextField label="Woke up" type="time" value={d.wake} onChange={(e) => setD({ ...d, wake: e.target.value })} />
        </div>
        <TextField
          label="Correct duration (hours)"
          type="number"
          min={0}
          max={24}
          step="0.25"
          value={d.override}
          placeholder={(computed / 60).toFixed(2)}
          onChange={(e) => setD({ ...d, override: e.target.value })}
          hint={`Calculated: ${formatDuration(computed)}. Leave blank to use it.`}
        />
        <Field label="How rested do you feel?" optional>
          <Select value={d.quality} onChange={(e) => setD({ ...d, quality: e.target.value })}>
            <option value="">Not rated</option>
            {[1, 2, 3, 4, 5].map((q) => (
              <option key={q} value={q}>{"★".repeat(q)}</option>
            ))}
          </Select>
        </Field>
        <Field label="Note" optional>
          <Textarea value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} rows={2} maxLength={500} />
        </Field>
      </div>
    </Dialog>
  );
}

function WeekChart({ days, water, sleep, waterGoal, sleepGoal, className }: { days: DateKey[]; water: { amount_ml: number; log_date: string }[]; sleep: SleepLog[]; waterGoal: number; sleepGoal: number; className?: string }) {
  const rows = days.map((d) => ({
    d,
    water: progressPct(waterTotal(water, d), waterGoal),
    sleep: progressPct(sleep.find((s) => s.sleep_date === d)?.duration_min ?? 0, sleepGoal),
  }));
  return (
    <section className={cn(glass, "bg-gradient-to-br from-[#eef2e6]/90 to-white/60", className)} aria-labelledby="week-title">
      <div className="flex items-start justify-between">
        <h2 id="week-title" className="text-[19px] font-bold">This week</h2>
        <span className="text-[12px] text-muted">% of daily goal</span>
      </div>
      <div className="mt-4 flex h-[150px] items-end justify-between gap-2" role="img" aria-label={`Weekly water and sleep: ${rows.map((r) => `${fmt.weekdayShort(r.d)} water ${Math.round(r.water)}%, sleep ${Math.round(r.sleep)}%`).join("; ")}`}>
        {rows.map((r) => (
          <div key={r.d} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex h-[120px] items-end gap-1">
              <span className="w-2.5 rounded-full bg-[#9b8bd0] transition-[height] duration-500" style={{ height: `${Math.max(4, r.sleep)}%` }} />
              <span className="w-2.5 rounded-full bg-[#86bcd6] transition-[height] duration-500" style={{ height: `${Math.max(4, r.water)}%` }} />
            </div>
            <span className="text-[11px] text-muted">{fmt.weekdayShort(r.d).slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#9b8bd0]" /> Sleep</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#86bcd6]" /> Water</span>
      </div>
    </section>
  );
}

function StepsCard({ logs, today, goal, className }: { logs: StepLog[]; today: DateKey; goal: number; className?: string }) {
  const { upsert, remove } = useTable<StepLog>("step_logs");
  const todayLog = logs.find((l) => l.log_date === today);
  const steps = todayLog?.steps ?? 0;
  const [value, setValue] = useState("");
  const save = (n: number) => upsert.mutate({ values: { log_date: today, steps: Math.max(0, Math.min(200000, Math.round(n))) }, onConflict: "user_id,log_date" });
  return (
    <section className={cn(glass, "bg-gradient-to-br from-[#e5f1ea]/90 to-white/60", className)} aria-labelledby="steps-title">
      <div className="flex items-start justify-between">
        <h2 id="steps-title" className="text-[19px] font-bold">Steps</h2>
        <span className="text-[12px] text-muted">manual entry</span>
      </div>
      <div className="mt-3 flex items-center gap-5">
        <ProgressRing value={progressPct(steps, goal)} size={112} stroke={10} tone="mint" label={`${steps} of ${goal} steps`}>
          <div>
            <p className="text-[20px] font-bold">{steps.toLocaleString("en-IN")}</p>
            <p className="text-[11px] text-muted">of {goal.toLocaleString("en-IN")}</p>
          </div>
        </ProgressRing>
        <div className="flex flex-col gap-2">
          <Button size="sm" className="!bg-white/80" onClick={() => save(steps + 1000)}>
            <Footprints className="h-4 w-4" /> + 1,000
          </Button>
          {todayLog ? (
            <Button size="sm" variant="ghost" onClick={() => remove.mutate(todayLog.id)}>
              Reset
            </Button>
          ) : null}
        </div>
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (value !== "") {
            save(Number(value));
            setValue("");
          }
        }}
      >
        <Input type="number" min={0} max={200000} placeholder="Set today's steps" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Today's steps" className="!min-h-9 !py-1 text-sm" />
        <Button size="sm" type="submit" variant="primary">Save</Button>
      </form>
    </section>
  );
}

function WorkoutsCard({ types, workouts, weekCount, goal, today, className }: { types: WorkoutType[]; workouts: WorkoutLog[]; weekCount: number; goal: number; today: DateKey; className?: string }) {
  const { insert, remove } = useTable<WorkoutLog>("workout_logs");
  const typeTable = useTable<WorkoutType>("workout_types");
  const toast = useToast();
  const [type, setType] = useState("");
  const [duration, setDuration] = useState(30);
  const [intensity, setIntensity] = useState<"easy" | "moderate" | "hard">("moderate");
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [newType, setNewType] = useState("");
  const selected = type || types[0]?.name || "";

  async function log() {
    if (!selected) return;
    await insert.mutateAsync({ workout_type: selected, duration_min: duration, intensity, performed_on: date, notes: notes.trim() || null });
    setNotes("");
    toast.success(`${selected} logged`);
  }

  return (
    <section className={cn(glass, "bg-gradient-to-br from-[#f3ede2]/90 to-white/60", className)} aria-labelledby="workouts-title">
      <div className="flex items-start justify-between">
        <h2 id="workouts-title" className="text-[19px] font-bold">Workouts</h2>
        <span className="text-[12px] text-muted">goal {goal} a week</span>
      </div>
      <div className="mt-3 grid gap-5 md:grid-cols-[auto_1fr]">
        <ProgressRing value={progressPct(weekCount, goal)} size={112} stroke={10} tone="peach" label={`${weekCount} of ${goal} workouts this week`}>
          <div>
            <p className="text-[26px] font-bold">{weekCount}</p>
            <p className="text-[11px] text-muted">this week</p>
          </div>
        </ProgressRing>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Workout type">
            {types.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected === t.name}
                onClick={() => setType(t.name)}
                className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", selected === t.name ? "bg-sidebar text-white" : "bg-white/80 text-ink hover:bg-white")}
              >
                {t.name}
              </button>
            ))}
            <form
              className="flex"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newType.trim()) return;
                await typeTable.insert.mutateAsync({ name: newType.trim().slice(0, 40), position: types.length });
                setType(newType.trim());
                setNewType("");
              }}
            >
              <Input value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="+ type" aria-label="Add workout type" className="!min-h-8 w-24 !rounded-full !py-1 text-[13px]" maxLength={40} />
            </form>
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Duration">
            {[15, 30, 45, 60, 90].map((m) => (
              <button key={m} type="button" role="radio" aria-checked={duration === m} onClick={() => setDuration(m)}
                className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold", duration === m ? "bg-sidebar text-white" : "bg-white/80 hover:bg-white")}>
                {m} min
              </button>
            ))}
            <Input type="number" min={1} max={1440} value={duration} onChange={(e) => setDuration(Math.max(1, Number(e.target.value) || 1))} aria-label="Custom duration in minutes" className="!min-h-8 w-20 !rounded-full !py-1 text-[13px]" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" label="Intensity" value={intensity} onChange={setIntensity} options={[{ value: "easy", label: "Easy" }, { value: "moderate", label: "Moderate" }, { value: "hard", label: "Hard" }]} className="!bg-white/70" />
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Workout date" className="!min-h-8 w-[150px] !py-1 text-[13px]" />
          </div>
          <div className="flex gap-2">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Workout notes" maxLength={1000} className="!min-h-9 !py-1 text-sm" />
            <Button variant="primary" onClick={log} loading={insert.isPending} disabled={!selected}>
              <Dumbbell className="h-4 w-4" /> Log workout
            </Button>
          </div>
        </div>
      </div>
      {workouts.length ? (
        <ul className="mt-4 flex flex-wrap gap-2 border-t border-black/5 pt-3">
          {workouts.slice(0, 8).map((w) => (
            <li key={w.id} className="group flex items-center gap-1.5 rounded-full bg-white/70 py-1 pr-1.5 pl-3 text-[12.5px]">
              <span className="font-semibold">{fmt.weekdayShort(w.performed_on)}</span> · {w.workout_type} {w.duration_min}m
              <button type="button" aria-label={`Delete ${w.workout_type} on ${fmt.short(w.performed_on)}`} onClick={() => remove.mutate(w.id)} className="rounded-full p-0.5 text-muted hover:bg-black/5 hover:text-danger">
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function MonthSummary({ month, onMonth, water, sleep, workouts, steps, waterGoal, today }: { month: string; onMonth: (m: string) => void; water: { amount_ml: number; log_date: string }[]; sleep: SleepLog[]; workouts: WorkoutLog[]; steps: StepLog[]; waterGoal: number; today: DateKey }) {
  const { start, end } = monthRange(month);
  const stats = useMemo(() => {
    const days = eachDay(start, end < today ? end : today);
    const waterDays = days.map((d) => waterTotal(water, d));
    const logged = waterDays.filter((v) => v > 0);
    const sl = sleep.filter((s) => s.sleep_date >= start && s.sleep_date <= end);
    const wo = workouts.filter((w) => w.performed_on >= start && w.performed_on <= end);
    const st = steps.filter((s) => s.log_date >= start && s.log_date <= end);
    return {
      avgWater: logged.length ? Math.round(logged.reduce((a, b) => a + b, 0) / logged.length) : 0,
      goalDays: waterDays.filter((v) => v >= waterGoal).length,
      avgSleep: sl.length ? Math.round(sl.reduce((a, s) => a + s.duration_min, 0) / sl.length) : 0,
      sleepNights: sl.length,
      workouts: wo.length,
      minutes: wo.reduce((a, w) => a + w.duration_min, 0),
      avgSteps: st.length ? Math.round(st.reduce((a, s) => a + s.steps, 0) / st.length) : 0,
    };
  }, [start, end, today, water, sleep, workouts, steps, waterGoal]);

  return (
    <section className={cn(glass, "mt-4")} aria-labelledby="month-summary">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="month-summary" className="text-[19px] font-bold">Monthly summary</h2>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month">‹</Button>
          <span className="min-w-[130px] text-center text-sm font-semibold">{fmt.monthYear(start)}</span>
          <Button size="sm" variant="ghost" onClick={() => onMonth(shiftMonth(month, 1))} aria-label="Next month" disabled={month >= monthKey(today)}>›</Button>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div><dt className="text-[12px] text-muted">Average water (logged days)</dt><dd className="text-xl font-bold">{stats.avgWater} ml</dd><dd className="text-[12px] text-muted">{plural(stats.goalDays, "day")} at goal</dd></div>
        <div><dt className="text-[12px] text-muted">Average sleep</dt><dd className="text-xl font-bold">{stats.avgSleep ? formatDuration(stats.avgSleep) : "—"}</dd><dd className="text-[12px] text-muted">{plural(stats.sleepNights, "night")} logged</dd></div>
        <div><dt className="text-[12px] text-muted">Workouts</dt><dd className="text-xl font-bold">{stats.workouts}</dd><dd className="text-[12px] text-muted">{formatDuration(stats.minutes)} total</dd></div>
        <div><dt className="text-[12px] text-muted">Average steps</dt><dd className="text-xl font-bold">{stats.avgSteps ? stats.avgSteps.toLocaleString("en-IN") : "—"}</dd></div>
      </dl>
    </section>
  );
}

function GoalsDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (p: Record<string, number>) => Promise<unknown> }) {
  const { profile } = useProfile();
  const [d, setD] = useState({ water: "", sleep: "", workouts: "", steps: "" });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setD({ water: String(profile.water_goal_ml), sleep: String(profile.sleep_goal_min / 60), workouts: String(profile.workout_goal_per_week), steps: String(profile.steps_goal) });
  }, [open, profile]);
  return (
    <Dialog open={open} onClose={onClose} title="Health goals" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={async () => {
        await onSave({
          water_goal_ml: Math.max(250, Math.min(10000, Math.round(Number(d.water) || 2000))),
          sleep_goal_min: Math.max(60, Math.min(900, Math.round((Number(d.sleep) || 8) * 60))),
          workout_goal_per_week: Math.max(0, Math.min(21, Math.round(Number(d.workouts) || 0))),
          steps_goal: Math.max(0, Math.min(100000, Math.round(Number(d.steps) || 0))),
        });
        onClose();
      }}>Save</Button></>}>
      <div className="space-y-4">
        <TextField label="Daily water (ml)" type="number" min={250} max={10000} step={50} value={d.water} onChange={(e) => setD({ ...d, water: e.target.value })} />
        <TextField label="Sleep (hours)" type="number" min={1} max={15} step={0.25} value={d.sleep} onChange={(e) => setD({ ...d, sleep: e.target.value })} />
        <TextField label="Workouts per week" type="number" min={0} max={21} value={d.workouts} onChange={(e) => setD({ ...d, workouts: e.target.value })} />
        <TextField label="Daily steps" type="number" min={0} max={100000} step={500} value={d.steps} onChange={(e) => setD({ ...d, steps: e.target.value })} />
      </div>
    </Dialog>
  );
}
