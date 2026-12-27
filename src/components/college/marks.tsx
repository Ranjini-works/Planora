"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Plus, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea, TextField } from "@/components/ui/field";
import { EmptyState, ProgressBar } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/confirm";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { fmt } from "@/lib/format";
import { roundPct } from "@/lib/calculations/attendance";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { AssessmentMark, CollegeSubject } from "@/types/db";
import { subjectLabel } from "./use-college";

function MarkDialog({ open, onClose, mark, subjects }: { open: boolean; onClose: () => void; mark?: AssessmentMark | null; subjects: CollegeSubject[] }) {
  const { today } = useNow();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<AssessmentMark>("assessment_marks");
  const [d, setD] = useState({ subject_id: "", name: "", scored: "", max: "", date: today, note: "" });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setD({
        subject_id: mark?.subject_id ?? subjects[0]?.id ?? "",
        name: mark?.name ?? "",
        scored: mark ? String(mark.scored) : "",
        max: mark ? String(mark.max_marks) : "",
        date: mark?.assessed_on ?? today,
        note: mark?.note ?? "",
      });
      setError(null);
    }
  }, [open, mark, subjects, today]);

  async function save() {
    const scored = Number(d.scored);
    const max = Number(d.max);
    if (!d.subject_id || !d.name.trim()) return setError("Choose a subject and name the assessment");
    if (!(max > 0) || !(scored >= 0)) return setError("Enter valid marks");
    if (scored > max) return setError("Scored marks cannot exceed the maximum");
    const row = { subject_id: d.subject_id, name: d.name.trim().slice(0, 120), scored, max_marks: max, assessed_on: d.date, note: d.note.trim() || null };
    if (mark) await update.mutateAsync({ id: mark.id, ...row });
    else await insert.mutateAsync(row);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mark ? "Edit result" : "Add a result"}
      size="sm"
      footer={
        <>
          {mark ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: "Delete this result?" })) { await remove.mutateAsync(mark.id); onClose(); } }}>
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} loading={insert.isPending || update.isPending}>Save</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Subject">
          <Select value={d.subject_id} onChange={(e) => setD({ ...d, subject_id: e.target.value })}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{subjectLabel(s)}</option>
            ))}
          </Select>
        </Field>
        <TextField label="Assessment" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. Mid-term 1" maxLength={120} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Scored" type="number" min={0} step="any" value={d.scored} onChange={(e) => setD({ ...d, scored: e.target.value })} />
          <TextField label="Out of" type="number" min={0.01} step="any" value={d.max} onChange={(e) => setD({ ...d, max: e.target.value })} />
        </div>
        <TextField label="Date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        <Field label="Note" optional>
          <Textarea value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} rows={2} maxLength={500} />
        </Field>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function MarksPanel({ subjects }: { subjects: CollegeSubject[] }) {
  const [form, setForm] = useState<{ open: boolean; mark?: AssessmentMark | null }>({ open: false });
  const ids = subjects.map((s) => s.id);
  const q = useRows<AssessmentMark[]>(["assessment_marks", ids.join(",")], (sb) => sb.from("assessment_marks").select("*").in("subject_id", ids).order("assessed_on", { ascending: false }), { enabled: ids.length > 0 });
  const marks = useMemo(() => q.data ?? [], [q.data]);

  const summary = useMemo(() => {
    const per = subjects.map((s) => {
      const list = marks.filter((m) => m.subject_id === s.id);
      const scored = list.reduce((a, m) => a + Number(m.scored), 0);
      const max = list.reduce((a, m) => a + Number(m.max_marks), 0);
      return { subject: s, count: list.length, pct: max ? (scored / max) * 100 : null, scored, max };
    });
    const scored = per.reduce((a, p) => a + p.scored, 0);
    const max = per.reduce((a, p) => a + p.max, 0);
    return { per, overall: max ? (scored / max) * 100 : null };
  }, [marks, subjects]);

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight">Marks</h2>
          <p className="text-sm text-muted">Term average: <strong>{roundPct(summary.overall)}</strong> (total scored ÷ total maximum)</p>
        </div>
        <Button size="sm" variant="primary" disabled={!subjects.length} onClick={() => setForm({ open: true })}>
          <Plus className="h-4 w-4" /> Add result
        </Button>
      </div>
      {marks.length === 0 ? (
        <EmptyState icon={Award} tone="butter" title="No results yet" description="Record tests and exams as you get them back. Bloom never guesses marks." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <p className="eyebrow">By subject</p>
            {summary.per.filter((p) => p.count).map((p) => (
              <div key={p.subject.id} className={toneClass(p.subject.color)}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{subjectLabel(p.subject)}</span>
                  <span>{roundPct(p.pct)} <span className="text-muted">· {p.count} result{p.count === 1 ? "" : "s"}</span></span>
                </div>
                <ProgressBar value={p.pct ?? 0} tone={p.subject.color} className="mt-1.5" label={`${p.subject.name} average`} />
              </div>
            ))}
          </div>
          <div>
            <p className="eyebrow mb-2">Recent results</p>
            <ul className="divide-y divide-line">
              {marks.slice(0, 30).map((m) => {
                const s = subjects.find((x) => x.id === m.subject_id);
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => setForm({ open: true, mark: m })} className="flex w-full items-center gap-3 py-2.5 text-left">
                      <span className={cn("h-2.5 w-2.5 rounded-full bg-[var(--tone-ink)]", toneClass(s?.color))} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{m.name}</span>
                        <span className="text-[12px] text-muted">{subjectLabel(s)} · {fmt.short(m.assessed_on)}</span>
                      </span>
                      <span className="text-right text-sm">
                        <strong>{Number(m.scored)}</strong>/{Number(m.max_marks)}
                        <span className="block text-[12px] text-muted">{roundPct((Number(m.scored) / Number(m.max_marks)) * 100)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
      <MarkDialog open={form.open} mark={form.mark} subjects={subjects} onClose={() => setForm({ open: false })} />
    </section>
  );
}
