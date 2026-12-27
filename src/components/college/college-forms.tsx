"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, Switch, TextField } from "@/components/ui/field";
import { TonePicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { WEEKDAY_LONG, orderedWeekdays } from "@/lib/format";
import { getSupabase } from "@/lib/supabase/client";
import type { CollegeSubject, CollegeTerm, TimetableSlot } from "@/types/db";

export function TermDialog({ open, onClose, term, onSaved }: { open: boolean; onClose: () => void; term?: CollegeTerm | null; onSaved?: (t: CollegeTerm) => void }) {
  const { insert, update, remove } = useTable<CollegeTerm>("college_terms", ["college_subjects", "timetable_slots"]);
  const confirm = useConfirm();
  const toast = useToast();
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [current, setCurrent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(term?.name ?? "");
      setStart(term?.start_date ?? "");
      setEnd(term?.end_date ?? "");
      setCurrent(term?.is_current ?? true);
      setError(null);
    }
  }, [open, term]);

  async function save() {
    if (!name.trim() || !start || !end) return setError("Name, start and end dates are required");
    if (end < start) return setError("The term ends before it starts");
    if (current) {
      // Only one current term at a time.
      await getSupabase().from("college_terms").update({ is_current: false }).eq("is_current", true);
    }
    const row = { name: name.trim().slice(0, 80), start_date: start, end_date: end, is_current: current };
    const saved = term ? await update.mutateAsync({ id: term.id, ...row }) : (await insert.mutateAsync(row))[0];
    toast.success("Term saved");
    onSaved?.(saved);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={term ? "Edit term" : "New term / semester"}
      size="sm"
      footer={
        <>
          {term ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: `Delete ${term.name}?`, message: "Its subjects, timetable, attendance and marks will be deleted too." }))) return;
                await remove.mutateAsync(term.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={insert.isPending || update.isPending}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Semester 3" maxLength={80} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Starts" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <TextField label="Ends" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <Switch checked={current} onChange={setCurrent} label="Current term" description="Used for Today, the dashboard and reminders." />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function SubjectDialog({ open, onClose, subject, termId }: { open: boolean; onClose: () => void; subject?: CollegeSubject | null; termId: string }) {
  const { profile } = useProfile();
  const { insert, update, remove } = useTable<CollegeSubject>("college_subjects", ["timetable_slots", "attendance_records"]);
  const confirm = useConfirm();
  const toast = useToast();
  const [d, setD] = useState({ name: "", code: "", faculty: "", color: "lavender", credits: "", target: "" });
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setD({
        name: subject?.name ?? "",
        code: subject?.code ?? "",
        faculty: subject?.faculty ?? "",
        color: subject?.color ?? "lavender",
        credits: subject?.credits != null ? String(subject.credits) : "",
        target: subject?.target_attendance != null ? String(subject.target_attendance) : "",
      });
    }
  }, [open, subject]);

  async function save() {
    if (!d.name.trim()) return;
    const target = d.target === "" ? null : Math.max(0, Math.min(100, Number(d.target)));
    const row = {
      name: d.name.trim().slice(0, 120),
      code: d.code.trim().slice(0, 20) || null,
      faculty: d.faculty.trim().slice(0, 120) || null,
      color: d.color,
      credits: d.credits === "" ? null : Number(d.credits),
      target_attendance: target,
    };
    if (subject) await update.mutateAsync({ id: subject.id, ...row });
    else await insert.mutateAsync({ ...row, term_id: termId });
    toast.success("Subject saved");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={subject ? "Edit subject" : "New subject"}
      footer={
        <>
          {subject ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: `Delete ${subject.name}?`, message: "Its timetable slots, attendance and marks will be deleted." }))) return;
                await remove.mutateAsync(subject.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={!d.name.trim()} loading={insert.isPending || update.isPending}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <TextField label="Subject name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={120} autoFocus />
          <TextField label="Short code" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value })} maxLength={20} optional />
        </div>
        <TextField label="Faculty" value={d.faculty} onChange={(e) => setD({ ...d, faculty: e.target.value })} maxLength={120} optional />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Credits" type="number" min={0} step="0.5" value={d.credits} onChange={(e) => setD({ ...d, credits: e.target.value })} optional />
          <TextField
            label="Attendance target %"
            type="number"
            min={0}
            max={100}
            value={d.target}
            placeholder={String(profile.attendance_target)}
            onChange={(e) => setD({ ...d, target: e.target.value })}
            hint={`Blank uses your default (${profile.attendance_target}%)`}
          />
        </div>
        <TonePicker value={d.color} onChange={(v) => setD({ ...d, color: v })} />
      </div>
    </Dialog>
  );
}

export function SlotDialog({
  open,
  onClose,
  slot,
  termId,
  subjects,
  defaultWeekday,
}: {
  open: boolean;
  onClose: () => void;
  slot?: TimetableSlot | null;
  termId: string;
  subjects: CollegeSubject[];
  defaultWeekday?: number;
}) {
  const { profile } = useProfile();
  const { insert, update, remove } = useTable<TimetableSlot>("timetable_slots");
  const confirm = useConfirm();
  const toast = useToast();
  const [d, setD] = useState({ weekday: 1, subject_id: "", start: "09:00", end: "10:00", room: "", faculty: "", from: "", to: "" });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setD({
        weekday: slot?.weekday ?? defaultWeekday ?? 1,
        subject_id: slot?.subject_id ?? subjects[0]?.id ?? "",
        start: slot?.start_time.slice(0, 5) ?? "09:00",
        end: slot?.end_time.slice(0, 5) ?? "10:00",
        room: slot?.room ?? "",
        faculty: slot?.faculty ?? "",
        from: slot?.valid_from ?? "",
        to: slot?.valid_to ?? "",
      });
      setError(null);
    }
  }, [open, slot, subjects, defaultWeekday]);

  async function save() {
    if (!d.subject_id) return setError("Add a subject first");
    if (d.end <= d.start) return setError("End time must be after start time");
    const row = {
      weekday: d.weekday,
      subject_id: d.subject_id,
      start_time: d.start,
      end_time: d.end,
      room: d.room.trim().slice(0, 60) || null,
      faculty: d.faculty.trim().slice(0, 120) || null,
      valid_from: d.from || null,
      valid_to: d.to || null,
    };
    if (slot) await update.mutateAsync({ id: slot.id, ...row });
    else await insert.mutateAsync({ ...row, term_id: termId });
    toast.success("Timetable updated");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={slot ? "Edit class" : "Add class to timetable"}
      description="Editing the timetable never deletes attendance you have already marked."
      footer={
        <>
          {slot ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: "Remove this class from the timetable?", message: "Attendance already recorded for it is kept." }))) return;
                await remove.mutateAsync(slot.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} loading={insert.isPending || update.isPending}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Day">
            <Select value={d.weekday} onChange={(e) => setD({ ...d, weekday: Number(e.target.value) })}>
              {orderedWeekdays(profile.week_start).map((w) => (
                <option key={w} value={w}>
                  {WEEKDAY_LONG[w]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject">
            <Select value={d.subject_id} onChange={(e) => setD({ ...d, subject_id: e.target.value })}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `${s.code} · ` : ""}
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <TextField label="Starts" type="time" value={d.start} onChange={(e) => setD({ ...d, start: e.target.value })} />
          <TextField label="Ends" type="time" value={d.end} onChange={(e) => setD({ ...d, end: e.target.value })} />
          <TextField label="Room" value={d.room} onChange={(e) => setD({ ...d, room: e.target.value })} optional maxLength={60} />
          <TextField label="Faculty" value={d.faculty} onChange={(e) => setD({ ...d, faculty: e.target.value })} optional maxLength={120} />
          <TextField label="Valid from" type="date" value={d.from} onChange={(e) => setD({ ...d, from: e.target.value })} optional hint="For schedule changes mid-term" />
          <TextField label="Valid until" type="date" value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} optional />
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}
