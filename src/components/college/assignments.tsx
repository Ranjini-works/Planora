"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, TextField } from "@/components/ui/field";
import { Badge, EmptyState, Segmented } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { dateKeyInZone, timeInZone, zonedToInstant } from "@/lib/calculations/dates";
import { PRIORITIES, REMINDER_OPTIONS, priorityTone, toNullableInt } from "@/lib/options";
import { formatInstant } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn, isHttpUrl } from "@/lib/utils";
import type { Assignment, AssignmentStatus, CollegeSubject, Priority } from "@/types/db";
import { subjectLabel } from "./use-college";

export const ASSIGNMENT_STATUSES: { value: AssignmentStatus; label: string; tone: string }[] = [
  { value: "not_started", label: "Not started", tone: "neutral" },
  { value: "in_progress", label: "In progress", tone: "butter" },
  { value: "submitted", label: "Submitted", tone: "blue" },
  { value: "graded", label: "Graded", tone: "sage" },
];

export function AssignmentFormDialog({ open, onClose, assignment, subjects }: { open: boolean; onClose: () => void; assignment?: Assignment | null; subjects?: CollegeSubject[] }) {
  const { tz, today } = useNow();
  const toast = useToast();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<Assignment>("assignments");
  const allSubjectsQ = useRows<CollegeSubject[]>(["college_subjects", "all"], (sb) => sb.from("college_subjects").select("*").order("name"), { enabled: !subjects });
  const subjectList = subjects ?? allSubjectsQ.data ?? [];
  const [d, setD] = useState({ title: "", subject_id: "", description: "", date: "", time: "23:59", status: "not_started" as AssignmentStatus, priority: "normal" as Priority, link: "", reminder: "1440" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const due = assignment?.due_at ? new Date(assignment.due_at) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD({
      title: assignment?.title ?? "",
      subject_id: assignment?.subject_id ?? "",
      description: assignment?.description ?? "",
      date: due ? dateKeyInZone(due, tz) : today,
      time: due ? timeInZone(due, tz) : "23:59",
      status: assignment?.status ?? "not_started",
      priority: assignment?.priority ?? "normal",
      link: assignment?.link_url ?? "",
      reminder: assignment ? (assignment.reminder_minutes_before == null ? "" : String(assignment.reminder_minutes_before)) : "1440",
    });
    setError(null);
  }, [open, assignment, tz, today]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return setError("Add a title");
    if (d.link && !isHttpUrl(d.link)) return setError("Links must start with http:// or https://");
    const row: Partial<Assignment> = {
      title: d.title.trim().slice(0, 200),
      subject_id: d.subject_id || null,
      description: d.description.trim() || null,
      due_at: d.date ? zonedToInstant(d.date, d.time || "23:59", tz).toISOString() : null,
      status: d.status,
      priority: d.priority,
      link_url: d.link.trim() || null,
      reminder_minutes_before: d.date ? toNullableInt(d.reminder) : null,
    };
    if (assignment) await update.mutateAsync({ id: assignment.id, ...row });
    else await insert.mutateAsync(row);
    toast.success("Assignment saved");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={assignment ? "Edit assignment" : "New assignment"}
      size="lg"
      footer={
        <>
          {assignment ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: "Delete this assignment?" }))) return;
                await remove.mutateAsync(assignment.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="assignment-form" loading={insert.isPending || update.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form id="assignment-form" onSubmit={submit} className="space-y-4">
        <TextField label="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={200} autoFocus />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject">
            <Select value={d.subject_id} onChange={(e) => setD({ ...d, subject_id: e.target.value })}>
              <option value="">No subject</option>
              {subjectList.map((s) => (
                <option key={s.id} value={s.id}>
                  {subjectLabel(s)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Due">
              <Input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
            </Field>
            <Field label="Time">
              <Input type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} className="w-[120px]" />
            </Field>
          </div>
          <Field label="Status">
            <Select value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as AssignmentStatus })}>
              {ASSIGNMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value as Priority })}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <TextField label="Link or attachment URL" type="url" value={d.link} onChange={(e) => setD({ ...d, link: e.target.value })} optional placeholder="https://" />
          <Field label="Reminder">
            <Select value={d.reminder} onChange={(e) => setD({ ...d, reminder: e.target.value })} disabled={!d.date}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Details" optional>
          <Textarea value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} rows={3} maxLength={5000} />
        </Field>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function AssignmentsPanel({ subjects, openId }: { subjects: CollegeSubject[]; openId?: string | null }) {
  const { tz, now } = useNow();
  const { update } = useTable<Assignment>("assignments");
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const [form, setForm] = useState<{ open: boolean; assignment?: Assignment | null }>({ open: false });
  const q = useRows<Assignment[]>(["assignments", "list"], (sb) => sb.from("assignments").select("*").order("due_at", { ascending: true, nullsFirst: false }).limit(1000));
  const subjectsById = new Map(subjects.map((s) => [s.id, s]));

  useEffect(() => {
    if (!openId || !q.data) return;
    const a = q.data.find((x) => x.id === openId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (a) setForm({ open: true, assignment: a });
  }, [openId, q.data]);

  const rows = useMemo(() => {
    const list = q.data ?? [];
    if (filter === "open") return list.filter((a) => a.status === "not_started" || a.status === "in_progress");
    if (filter === "done") return list.filter((a) => a.status === "submitted" || a.status === "graded");
    return list;
  }, [q.data, filter]);

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px] font-bold tracking-tight">Assignments</h2>
        <div className="flex items-center gap-2">
          <Segmented size="sm" label="Filter" value={filter} onChange={setFilter} options={[{ value: "open", label: "Open" }, { value: "done", label: "Submitted" }, { value: "all", label: "All" }]} />
          <Button size="sm" variant="primary" onClick={() => setForm({ open: true })}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={BookOpen} tone="peach" title={filter === "open" ? "No open assignments" : "Nothing here yet"} description="Add assignments with due dates to see them on your calendar and dashboard." />
      ) : (
        <ul className="space-y-2">
          {rows.map((a) => {
            const subject = a.subject_id ? subjectsById.get(a.subject_id) : undefined;
            const overdue = a.due_at && new Date(a.due_at) < now && (a.status === "not_started" || a.status === "in_progress");
            return (
              <li key={a.id} className={cn("flex flex-col gap-2 rounded-2xl border border-line bg-white p-3.5 sm:flex-row sm:items-center", toneClass(subject?.color))}>
                <span className="hidden h-10 w-1.5 shrink-0 rounded-full bg-[var(--tone-ink)] sm:block" aria-hidden />
                <button type="button" onClick={() => setForm({ open: true, assignment: a })} className="min-w-0 flex-1 text-left">
                  <p className="font-semibold">{a.title}</p>
                  <p className={cn("text-[12.5px] text-muted", overdue && "font-semibold text-danger")}>
                    {subject ? `${subjectLabel(subject)} · ` : ""}
                    {a.due_at ? `${overdue ? "Overdue · " : "Due "}${formatInstant(a.due_at, tz, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : "No due date"}
                  </p>
                </button>
                <div className="flex items-center gap-2">
                  {a.priority !== "normal" ? <Badge tone={priorityTone(a.priority)}>{a.priority}</Badge> : null}
                  {a.link_url && isHttpUrl(a.link_url) ? (
                    <a href={a.link_url} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="rounded-lg p-1.5 text-muted hover:bg-black/5">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : null}
                  <Select aria-label={`Status of ${a.title}`} value={a.status} onChange={(e) => update.mutate({ id: a.id, status: e.target.value as AssignmentStatus })} className="!min-h-8 !py-1 text-[13px]">
                    {ASSIGNMENT_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <AssignmentFormDialog open={form.open} assignment={form.assignment} subjects={subjects} onClose={() => setForm({ open: false })} />
    </section>
  );
}
