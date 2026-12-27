"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GraduationCap, MapPin, Pencil, Plus, Settings2 } from "lucide-react";
import { PageHeader, EmptyState, ErrorState, LoadingCards, Tabs, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/field";
import { useNow } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { isDateKey } from "@/lib/calculations/dates";
import { roundPct } from "@/lib/calculations/attendance";
import { formatTime, orderedWeekdays, WEEKDAY_LONG, WEEKDAY_SHORT, fmt } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { CollegeSubject, CollegeTerm, TimetableSlot } from "@/types/db";
import { pickCurrentTerm, subjectLabel, useSubjectStats, useTermData, useTerms } from "./use-college";
import { AttendanceSummary, DayAttendance, SubjectHistory, WhatIf, sessionsForDate, useMarkAttendance, useOnDutyNote } from "./attendance";
import { SlotDialog, SubjectDialog, TermDialog } from "./college-forms";
import { AssignmentsPanel } from "./assignments";
import { MarksPanel } from "./marks";

type Tab = "today" | "subjects" | "timetable" | "assignments" | "marks";

export function CollegeView() {
  const params = useSearchParams();
  const { today, time } = useNow();
  const { profile } = useProfile();
  const termsQ = useTerms();
  const terms = useMemo(() => termsQ.data ?? [], [termsQ.data]);
  const [termId, setTermId] = useState<string | undefined>();
  const term = terms.find((t) => t.id === termId) ?? pickCurrentTerm(terms, today);
  const { subjects, slots, attendance, loading, error } = useTermData(term?.id);
  const { perSubject, overall } = useSubjectStats(subjects, attendance);
  const paramTab = params.get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(paramTab ?? "today");
  const paramDate = params.get("date");
  const [date, setDate] = useState(paramDate && isDateKey(paramDate) ? paramDate : today);
  const [termDialog, setTermDialog] = useState<{ open: boolean; term?: CollegeTerm | null }>({ open: false });
  const [subjectDialog, setSubjectDialog] = useState<{ open: boolean; subject?: CollegeSubject | null }>({ open: false });
  const [slotDialog, setSlotDialog] = useState<{ open: boolean; slot?: TimetableSlot | null; weekday?: number }>({ open: false });
  const [detail, setDetail] = useState<CollegeSubject | null>(null);
  const mark = useMarkAttendance();
  const onDutyNote = useOnDutyNote();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (paramTab) setTab(paramTab);
  }, [paramTab]);

  if (termsQ.error || error) return <ErrorState onRetry={() => termsQ.refetch()} />;
  if (termsQ.isLoading) return <LoadingCards count={3} />;

  if (!term) {
    return (
      <div>
        <PageHeader title="College" description="Timetable, attendance, assignments and marks in one place." />
        <div className="card">
          <EmptyState
            icon={GraduationCap}
            tone="blue"
            title="Set up your first term"
            description="Create a semester, add your subjects, then enter your weekly timetable. Attendance tracking starts as soon as you mark your first class."
            action={
              <Button variant="primary" onClick={() => setTermDialog({ open: true })}>
                <Plus className="h-4 w-4" /> Create a term
              </Button>
            }
          />
        </div>
        <TermDialog open={termDialog.open} onClose={() => setTermDialog({ open: false })} onSaved={(t) => setTermId(t.id)} />
      </div>
    );
  }

  const nextClass = sessionsForDate(slots, term, today).find((s) => s.end_time.slice(0, 5) > time);
  const below = perSubject.filter((p) => p.below);
  const subjectsById = new Map(subjects.map((s) => [s.id, s]));

  return (
    <div>
      <PageHeader
        title="College"
        description={`${term.name} · ${fmt.short(term.start_date)} – ${fmt.shortYear(term.end_date)}`}
        actions={
          <>
            {terms.length > 1 ? (
              <Select aria-label="Term" value={term.id} onChange={(e) => setTermId(e.target.value)} className="!min-h-10 text-sm">
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.is_current ? " (current)" : ""}
                  </option>
                ))}
              </Select>
            ) : null}
            <Button size="icon" aria-label="Edit term" onClick={() => setTermDialog({ open: true, term })}>
              <Settings2 className="h-4 w-4" />
            </Button>
            <Button onClick={() => setTermDialog({ open: true })}>
              <Plus className="h-4 w-4" /> Term
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="lavender" label="Overall attendance" value={roundPct(overall.percentage)} sub={`${overall.attended} of ${overall.held} counted classes`} />
        <StatCard tone={below.length ? "rose" : "sage"} label="Below target" value={below.length} sub={below.length ? below.map((b) => b.subject.code || b.subject.name).join(", ") : "All subjects on track"} />
        <StatCard tone="blue" label="Next class" value={nextClass ? formatTime(nextClass.start_time) : "—"} sub={nextClass ? subjectLabel(subjectsById.get(nextClass.subject_id)) : "No more classes today"} />
        <StatCard tone="peach" label="Subjects" value={subjects.length} sub={`${slots.length} weekly classes`} />
      </div>

      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "today", label: "Attendance" },
          { value: "subjects", label: "Subjects", count: subjects.length },
          { value: "timetable", label: "Timetable" },
          { value: "assignments", label: "Assignments" },
          { value: "marks", label: "Marks" },
        ]}
      />

      {loading ? (
        <LoadingCards count={2} />
      ) : subjects.length === 0 && tab !== "assignments" ? (
        <div className="card">
          <EmptyState
            icon={GraduationCap}
            tone="lavender"
            title="Add your subjects"
            description="Each subject gets a colour, an optional code and faculty, and its own attendance target."
            action={
              <Button variant="primary" onClick={() => setSubjectDialog({ open: true })}>
                <Plus className="h-4 w-4" /> Add subject
              </Button>
            }
          />
        </div>
      ) : tab === "today" ? (
        <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <DayAttendance date={date} onDate={setDate} today={today} term={term} slots={slots} subjects={subjects} attendance={attendance} />
          <section className="card p-5">
            <h2 className="text-emph mb-1">Subject attendance</h2>
            <p className="mb-4 text-[12.5px] text-muted">Cancelled and unmarked classes never count. {onDutyNote}</p>
            <ul className="space-y-4">
              {perSubject.map((p) => (
                <li key={p.subject.id} className={toneClass(p.subject.color)}>
                  <button type="button" onClick={() => setDetail(p.subject)} className="w-full text-left">
                    <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--tone-ink)]" />
                      {subjectLabel(p.subject)}
                    </p>
                    <AttendanceSummary stats={p.stats} target={p.target} compact />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : tab === "subjects" ? (
        <section>
          <div className="mb-3 flex justify-end">
            <Button variant="primary" onClick={() => setSubjectDialog({ open: true })}>
              <Plus className="h-4 w-4" /> Add subject
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {perSubject.map((p) => (
              <article key={p.subject.id} className={cn("card-soft lift p-5", toneClass(p.subject.color))}>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="eyebrow !text-[var(--tone-ink)]">{p.subject.code ?? "Subject"}</p>
                    <h3 className="truncate text-[17px] font-bold">{p.subject.name}</h3>
                    {p.subject.faculty ? <p className="text-[13px] text-muted">{p.subject.faculty}</p> : null}
                  </div>
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${p.subject.name}`} onClick={() => setSubjectDialog({ open: true, subject: p.subject })}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
                <AttendanceSummary stats={p.stats} target={p.target} />
                <Button size="sm" className="mt-4 w-full" onClick={() => setDetail(p.subject)}>
                  History & what-if
                </Button>
              </article>
            ))}
          </div>
        </section>
      ) : tab === "timetable" ? (
        <section className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-bold tracking-tight">Weekly timetable</h2>
              <p className="text-sm text-muted">Classes appear on your calendar automatically. Changing the timetable keeps past attendance.</p>
            </div>
            <Button variant="primary" onClick={() => setSlotDialog({ open: true })}>
              <Plus className="h-4 w-4" /> Add class
            </Button>
          </div>
          <div className="scrollbar-thin -mx-1 overflow-x-auto px-1">
            <div className="grid min-w-[840px] grid-cols-7 gap-2">
              {orderedWeekdays(profile.week_start).map((w) => {
                const daySlots = slots.filter((s) => s.weekday === w);
                return (
                  <div key={w} className="rounded-2xl bg-surface-soft p-2">
                    <p className="mb-2 px-1 text-[12px] font-bold tracking-wide text-muted uppercase">{WEEKDAY_SHORT[w]}</p>
                    <ul className="space-y-1.5">
                      {daySlots.map((s) => {
                        const subj = subjectsById.get(s.subject_id);
                        return (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => setSlotDialog({ open: true, slot: s })}
                              className={cn("w-full rounded-xl bg-[var(--tone-bg)] p-2 text-left transition-shadow hover:shadow-card", toneClass(subj?.color))}
                            >
                              <p className="text-[12px] font-semibold text-[var(--tone-ink)]">
                                {formatTime(s.start_time)}–{formatTime(s.end_time)}
                              </p>
                              <p className="truncate text-[13px] font-semibold">{subj?.code || subj?.name}</p>
                              {s.room ? (
                                <p className="flex items-center gap-0.5 truncate text-[11.5px] text-muted">
                                  <MapPin className="h-3 w-3" /> {s.room}
                                </p>
                              ) : null}
                              {s.valid_from || s.valid_to ? <p className="text-[10.5px] text-muted">{s.valid_from ? `from ${fmt.short(s.valid_from)}` : ""} {s.valid_to ? `to ${fmt.short(s.valid_to)}` : ""}</p> : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <button
                      type="button"
                      onClick={() => setSlotDialog({ open: true, weekday: w })}
                      aria-label={`Add class on ${WEEKDAY_LONG[w]}`}
                      className="mt-1.5 grid h-8 w-full place-items-center rounded-xl border border-dashed border-line-strong text-muted hover:bg-white hover:text-ink"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : tab === "assignments" ? (
        <AssignmentsPanel subjects={subjects} openId={params.get("assignment")} />
      ) : (
        <MarksPanel subjects={subjects} />
      )}

      <TermDialog open={termDialog.open} term={termDialog.term} onClose={() => setTermDialog({ open: false })} onSaved={(t) => setTermId(t.id)} />
      <SubjectDialog open={subjectDialog.open} subject={subjectDialog.subject} termId={term.id} onClose={() => setSubjectDialog({ open: false })} />
      <SlotDialog open={slotDialog.open} slot={slotDialog.slot} termId={term.id} subjects={subjects} defaultWeekday={slotDialog.weekday} onClose={() => setSlotDialog({ open: false })} />
      <Dialog open={!!detail} onClose={() => setDetail(null)} title={detail ? subjectLabel(detail) : ""} size="lg">
        {detail
          ? (() => {
              const p = perSubject.find((x) => x.subject.id === detail.id);
              if (!p) return null;
              return (
                <div className="space-y-5">
                  <AttendanceSummary stats={p.stats} target={p.target} />
                  <div className="grid grid-cols-4 gap-2 text-center text-sm">
                    {[
                      ["Present", p.stats.present],
                      ["Absent", p.stats.absent],
                      ["On duty", p.stats.onDuty],
                      ["Cancelled", p.stats.cancelled],
                    ].map(([l, v]) => (
                      <div key={l} className="rounded-xl bg-surface-soft py-2">
                        <p className="text-lg font-bold">{v}</p>
                        <p className="text-[11.5px] text-muted">{l}</p>
                      </div>
                    ))}
                  </div>
                  <Trend records={p.records} />
                  <WhatIf stats={p.stats} target={p.target} />
                  <div>
                    <p className="text-emph mb-2">History</p>
                    <SubjectHistory records={p.records} onChange={(r, st) => mark(r.subject_id, r.session_date, r.start_time, st, r.slot_id)} />
                  </div>
                </div>
              );
            })()
          : null}
      </Dialog>
    </div>
  );
}

/** Running attendance % over the last 20 counted sessions. */
function Trend({ records }: { records: { session_date: string; start_time: string; status: string }[] }) {
  const { profile } = useProfile();
  const points = useMemo(() => {
    const sorted = [...records].filter((r) => r.status !== "cancelled" && (profile.on_duty_counts_as_present || r.status !== "on_duty")).sort((a, b) => (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time));
    let attended = 0;
    return sorted.map((r, i) => {
      if (r.status === "present" || r.status === "on_duty") attended += 1;
      return (attended / (i + 1)) * 100;
    }).slice(-20);
  }, [records, profile.on_duty_counts_as_present]);
  if (points.length < 2) return null;
  const w = 300;
  const h = 60;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * w},${h - (p / 100) * h}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full" role="img" aria-label={`Attendance trend, now ${Math.round(points[points.length - 1])}%`}>
        <path d={path} fill="none" stroke="var(--bloom-lavender-strong)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <figcaption className="text-[12px] text-muted">Running percentage over the last {points.length} counted classes</figcaption>
    </figure>
  );
}
