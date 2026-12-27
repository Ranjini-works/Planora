"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarOff, ChevronLeft, ChevronRight, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, TextField } from "@/components/ui/field";
import { EmptyState, ProgressBar } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm";
import { getSupabase } from "@/lib/supabase/client";
import { useProfile } from "@/lib/data/profile";
import { addDays, weekdayOf, type DateKey } from "@/lib/calculations/dates";
import { classesCanMiss, classesNeeded, projectedPercentage, roundPct, type AttendanceStats } from "@/lib/calculations/attendance";
import { fmt, formatTime } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn, errorMessage } from "@/lib/utils";
import type { AttendanceRecord, AttendanceStatus, CollegeSubject, CollegeTerm, TimetableSlot } from "@/types/db";
import { subjectLabel } from "./use-college";

export const STATUS_META: Record<AttendanceStatus, { label: string; short: string; cls: string }> = {
  present: { label: "Present", short: "P", cls: "bg-sage-strong text-white" },
  absent: { label: "Absent", short: "A", cls: "bg-danger text-white" },
  on_duty: { label: "On duty", short: "OD", cls: "bg-sky-strong text-white" },
  cancelled: { label: "Cancelled", short: "C", cls: "bg-neutral-strong text-white" },
};

export function useMarkAttendance() {
  const qc = useQueryClient();
  const toast = useToast();
  return async function mark(subjectId: string, date: DateKey, startTime: string, status: AttendanceStatus | null, slotId: string | null) {
    const sb = getSupabase();
    const time = startTime.slice(0, 5);
    const { error } = status
      ? await sb
          .from("attendance_records")
          .upsert({ subject_id: subjectId, session_date: date, start_time: time, status, slot_id: slotId }, { onConflict: "user_id,subject_id,session_date,start_time" })
      : await sb.from("attendance_records").delete().eq("subject_id", subjectId).eq("session_date", date).eq("start_time", time);
    if (error) toast.error(errorMessage(error));
    qc.invalidateQueries({ queryKey: ["attendance_records"] });
  };
}

export function sessionsForDate(slots: TimetableSlot[], term: CollegeTerm | undefined, date: DateKey): TimetableSlot[] {
  if (!term || date < term.start_date || date > term.end_date) return [];
  const dow = weekdayOf(date);
  return slots
    .filter((s) => s.weekday === dow && (!s.valid_from || date >= s.valid_from) && (!s.valid_to || date <= s.valid_to))
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
}

/** Daily attendance marking: one tap per class. Unmarked stays "not marked", never absent. */
export function DayAttendance({
  date,
  onDate,
  today,
  term,
  slots,
  subjects,
  attendance,
}: {
  date: DateKey;
  onDate: (d: DateKey) => void;
  today: DateKey;
  term: CollegeTerm | undefined;
  slots: TimetableSlot[];
  subjects: CollegeSubject[];
  attendance: AttendanceRecord[];
}) {
  const mark = useMarkAttendance();
  const [extraOpen, setExtraOpen] = useState(false);
  const sessions = sessionsForDate(slots, term, date);
  const subjectsById = new Map(subjects.map((s) => [s.id, s]));
  const recordFor = (subjectId: string, time: string) => attendance.find((r) => r.subject_id === subjectId && r.session_date === date && r.start_time.slice(0, 5) === time.slice(0, 5));
  const extras = attendance.filter((r) => r.session_date === date && !sessions.some((s) => s.subject_id === r.subject_id && s.start_time.slice(0, 5) === r.start_time.slice(0, 5)));
  const marked = sessions.filter((s) => recordFor(s.subject_id, s.start_time)).length;

  return (
    <section className="card p-5" aria-labelledby="day-classes">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="day-classes" className="text-[20px] font-bold tracking-tight">
            {date === today ? "Today's classes" : `Classes on ${fmt.long(date)}`}
          </h2>
          <p className="text-sm text-muted">
            {sessions.length ? `${marked} of ${sessions.length} marked` : "No classes scheduled"}
            {date > today ? " · future classes can be marked cancelled in advance" : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label="Previous day" onClick={() => onDate(addDays(date, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input type="date" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} className="!min-h-9 w-[150px] !py-1 text-sm" aria-label="Choose date" />
          <Button size="icon-sm" variant="ghost" aria-label="Next day" onClick={() => onDate(addDays(date, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {date !== today ? (
            <Button size="sm" variant="ghost" onClick={() => onDate(today)}>
              Today
            </Button>
          ) : null}
        </div>
      </div>

      {sessions.length === 0 && extras.length === 0 ? (
        <EmptyState icon={CalendarOff} tone="blue" title="Nothing scheduled" description="Add classes on the Timetable tab, or record an extra class below." />
      ) : (
        <ul className="space-y-2.5">
          {sessions.map((s) => {
            const subject = subjectsById.get(s.subject_id);
            const rec = recordFor(s.subject_id, s.start_time);
            return (
              <li key={s.id} className={cn("flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 sm:flex-row sm:items-center", toneClass(subject?.color))}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="h-10 w-1.5 shrink-0 rounded-full bg-[var(--tone-ink)]" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{subjectLabel(subject)}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
                      {s.room ? (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" /> {s.room}
                        </span>
                      ) : null}
                      {s.faculty ?? subject?.faculty ? <span>{s.faculty ?? subject?.faculty}</span> : null}
                    </p>
                  </div>
                </div>
                <StatusPicker
                  value={rec?.status ?? null}
                  disabledFuture={date > today}
                  onChange={(st) => mark(s.subject_id, date, s.start_time, st, s.id)}
                  label={subjectLabel(subject)}
                />
              </li>
            );
          })}
          {extras.map((r) => (
            <li key={r.id} className={cn("flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-white p-3.5 sm:flex-row sm:items-center", toneClass(subjectsById.get(r.subject_id)?.color))}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{subjectLabel(subjectsById.get(r.subject_id))}</p>
                <p className="text-[12.5px] text-muted">Extra class · {formatTime(r.start_time)}</p>
              </div>
              <StatusPicker value={r.status} onChange={(st) => mark(r.subject_id, date, r.start_time, st, null)} label="Extra class" />
            </li>
          ))}
        </ul>
      )}
      {subjects.length ? (
        <Button size="sm" variant="ghost" className="mt-3" onClick={() => setExtraOpen(true)}>
          <Plus className="h-4 w-4" /> Record an extra class
        </Button>
      ) : null}
      <ExtraSessionDialog open={extraOpen} onClose={() => setExtraOpen(false)} subjects={subjects} date={date} />
    </section>
  );
}

export function StatusPicker({
  value,
  onChange,
  label,
  disabledFuture,
}: {
  value: AttendanceStatus | null;
  onChange: (s: AttendanceStatus | null) => void;
  label: string;
  disabledFuture?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={`Attendance for ${label}`} className="flex flex-wrap gap-1.5">
      {(Object.keys(STATUS_META) as AttendanceStatus[]).map((st) => {
        const on = value === st;
        const disabled = disabledFuture && st !== "cancelled";
        return (
          <button
            key={st}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(on ? null : st)}
            className={cn(
              "press h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-35",
              on ? STATUS_META[st].cls : "border border-line-strong bg-white text-muted hover:text-ink",
            )}
          >
            {STATUS_META[st].label}
          </button>
        );
      })}
    </div>
  );
}

function ExtraSessionDialog({ open, onClose, subjects, date }: { open: boolean; onClose: () => void; subjects: CollegeSubject[]; date: DateKey }) {
  const mark = useMarkAttendance();
  const [subjectId, setSubjectId] = useState("");
  const [time, setTime] = useState("12:00");
  const [status, setStatus] = useState<AttendanceStatus>("present");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Extra class"
      description={fmt.full(date)}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              await mark(subjectId || subjects[0].id, date, time, status, null);
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Subject">
          <Select value={subjectId || subjects[0]?.id} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {subjectLabel(s)}
              </option>
            ))}
          </Select>
        </Field>
        <TextField label="Start time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <StatusPicker value={status} onChange={(s) => s && setStatus(s)} label="Extra class" />
      </div>
    </Dialog>
  );
}

export function AttendanceSummary({ stats, target, compact }: { stats: AttendanceStats; target: number; compact?: boolean }) {
  const pct = stats.percentage;
  const below = pct !== null && pct < target;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn("font-bold tracking-tight", compact ? "text-[20px]" : "text-[28px]", below && "text-danger")}>{roundPct(pct)}</span>
        <span className="text-[12.5px] text-muted">
          {stats.attended}/{stats.held} classes · target {target}%
        </span>
      </div>
      <div className="relative mt-2">
        <ProgressBar value={pct ?? 0} tone={below ? "rose" : "sage"} label="Attendance" />
        <span className="absolute -top-0.5 h-3 w-0.5 rounded bg-ink/60" style={{ left: `${target}%` }} aria-hidden title={`Target ${target}%`} />
      </div>
      {below ? (
        <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
          <AlertTriangle className="h-3.5 w-3.5" /> Below target
          {Number.isFinite(classesNeeded(stats.attended, stats.held, target)) ? ` · attend the next ${classesNeeded(stats.attended, stats.held, target)} to recover` : ""}
        </p>
      ) : pct !== null && !compact ? (
        <p className="mt-2 text-[12.5px] text-muted">You can miss {classesCanMiss(stats.attended, stats.held, target)} more and stay on target.</p>
      ) : null}
    </div>
  );
}

/** What-if calculator with the maths shown. */
export function WhatIf({ stats, target }: { stats: AttendanceStats; target: number }) {
  const [attend, setAttend] = useState(0);
  const [miss, setMiss] = useState(0);
  const projected = projectedPercentage(stats.attended, stats.held, attend, miss);
  const needed = classesNeeded(stats.attended, stats.held, target);
  return (
    <div className="rounded-2xl bg-surface-soft p-4">
      <p className="text-emph">What if…</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <TextField label="I attend the next" type="number" min={0} max={500} value={attend} onChange={(e) => setAttend(Math.max(0, Number(e.target.value) || 0))} hint="classes" />
        <TextField label="and miss" type="number" min={0} max={500} value={miss} onChange={(e) => setMiss(Math.max(0, Number(e.target.value) || 0))} hint="classes" />
      </div>
      <p className="mt-3 text-sm">
        Projected: <strong>{roundPct(projected)}</strong>
        <span className="ml-2 text-[12.5px] text-muted">
          = ({stats.attended} + {attend}) ÷ ({stats.held} + {attend} + {miss})
        </span>
      </p>
      <p className="mt-2 text-[12.5px] text-muted">
        {needed === 0
          ? `You are at or above ${target}%.`
          : Number.isFinite(needed)
            ? `To reach ${target}%: attend ${needed} in a row, because (${stats.attended} + ${needed}) ÷ (${stats.held} + ${needed}) = ${roundPct(projectedPercentage(stats.attended, stats.held, needed, 0))}.`
            : `A ${target}% target can no longer be reached this term.`}
      </p>
    </div>
  );
}

export function SubjectHistory({ records, onChange }: { records: AttendanceRecord[]; onChange: (r: AttendanceRecord, s: AttendanceStatus | null) => void }) {
  const confirm = useConfirm();
  const sorted = useMemo(() => [...records].sort((a, b) => b.session_date.localeCompare(a.session_date) || b.start_time.localeCompare(a.start_time)), [records]);
  if (!sorted.length) return <p className="text-sm text-muted">No attendance recorded yet.</p>;
  return (
    <ul className="divide-y divide-line">
      {sorted.slice(0, 60).map((r) => (
        <li key={r.id} className="flex items-center gap-3 py-2">
          <span className={cn("grid h-7 min-w-9 place-items-center rounded-full px-2 text-[11px] font-bold", STATUS_META[r.status].cls)}>{STATUS_META[r.status].short}</span>
          <span className="flex-1 text-sm">
            {fmt.long(r.session_date)} <span className="text-muted">· {formatTime(r.start_time)}</span>
          </span>
          <Select
            aria-label="Change status"
            value={r.status}
            onChange={(e) => onChange(r, e.target.value as AttendanceStatus)}
            className="!min-h-8 !py-1 text-[13px]"
          >
            {(Object.keys(STATUS_META) as AttendanceStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </Select>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-[12px] text-muted hover:bg-black/5 hover:text-danger"
            onClick={async () => {
              if (await confirm({ title: "Remove this record?", message: "The class goes back to “not marked”.", confirmLabel: "Remove" })) onChange(r, null);
            }}
          >
            Clear
          </button>
        </li>
      ))}
    </ul>
  );
}

export function useOnDutyNote() {
  const { profile } = useProfile();
  return profile.on_duty_counts_as_present ? "On duty counts as attended." : "On duty is kept separate and excluded from the percentage.";
}
