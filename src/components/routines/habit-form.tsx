"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea, TextField } from "@/components/ui/field";
import { Segmented } from "@/components/ui/misc";
import { TonePicker, WeekdayPicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { HABIT_ICONS } from "@/config/habit-icons";
import { toneClass } from "@/config/branding";
import { cn } from "@/lib/utils";
import type { Habit } from "@/types/db";

type Draft = Pick<Habit, "name" | "icon" | "color" | "target_type" | "weekdays" | "reminder_enabled" | "status" | "start_date"> & {
  description: string;
  target_value: string;
  unit: string;
  preferred_time: string;
};

function toDraft(h: Partial<Habit> | null | undefined, today: string): Draft {
  return {
    name: h?.name ?? "",
    icon: h?.icon ?? "sparkles",
    color: h?.color ?? "sage",
    description: h?.description ?? "",
    target_type: h?.target_type ?? "check",
    target_value: h?.target_value ? String(h.target_value) : "",
    unit: h?.unit ?? "",
    weekdays: h?.weekdays ?? [0, 1, 2, 3, 4, 5, 6],
    preferred_time: h?.preferred_time?.slice(0, 5) ?? "",
    reminder_enabled: h?.reminder_enabled ?? false,
    status: h?.status ?? "active",
    start_date: h?.start_date ?? today,
  };
}

export function HabitFormDialog({ open, onClose, habit, count = 0 }: { open: boolean; onClose: () => void; habit?: Habit | null; count?: number }) {
  const { profile } = useProfile();
  const { today } = useNow();
  const toast = useToast();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<Habit>("habits", ["habit_logs"]);
  const [d, setD] = useState<Draft>(() => toDraft(habit, today));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setD(toDraft(habit, today));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, habit?.id]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.name.trim()) return setError("Name your habit");
    if (!d.weekdays.length) return setError("Choose at least one day");
    const target = d.target_type === "quantity" ? Number(d.target_value) : null;
    if (d.target_type === "quantity" && (!target || target <= 0)) return setError("Set a target amount, e.g. 20");
    if (d.reminder_enabled && !d.preferred_time) return setError("Pick a time for the reminder");
    const row: Partial<Habit> = {
      name: d.name.trim().slice(0, 80),
      icon: d.icon,
      color: d.color,
      description: d.description.trim() || null,
      target_type: d.target_type,
      target_value: target,
      unit: d.target_type === "quantity" ? d.unit.trim().slice(0, 20) || null : null,
      weekdays: d.weekdays,
      preferred_time: d.preferred_time || null,
      reminder_enabled: d.reminder_enabled,
      status: d.status,
      start_date: d.start_date,
    };
    if (habit) await update.mutateAsync({ id: habit.id, ...row });
    else await insert.mutateAsync({ ...row, position: count });
    toast.success(habit ? "Habit updated" : "Habit added");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={habit ? "Edit habit" : "New habit"}
      size="lg"
      footer={
        <>
          {habit ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                if (!(await confirm({ title: `Delete “${habit.name}”?`, message: "All history for this habit will be deleted. Archive it instead to keep the history." }))) return;
                await remove.mutateAsync(habit.id);
                toast.success("Habit deleted");
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="habit-form" loading={insert.isPending || update.isPending}>
            Save habit
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={submit} className="space-y-5">
        <TextField label="Name" value={d.name} onChange={(e) => set("name", e.target.value)} maxLength={80} autoFocus placeholder="e.g. Study, Gym, Walk" />
        <div>
          <p className="mb-1.5 text-[13px] font-semibold">Icon</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
            {Object.entries(HABIT_ICONS).map(([key, { icon: Icon, label }]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={d.icon === key}
                aria-label={label}
                title={label}
                onClick={() => set("icon", key)}
                className={cn(
                  "grid h-10 w-10 place-items-center rounded-xl border transition-colors",
                  toneClass(d.color),
                  d.icon === key ? "border-[var(--tone-ink)] bg-[var(--tone-bg)] text-[var(--tone-ink)]" : "border-line bg-white text-muted hover:text-ink",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            ))}
          </div>
        </div>
        <TonePicker value={d.color} onChange={(v) => set("color", v)} />
        <Field label="Description" optional>
          <Textarea value={d.description} onChange={(e) => set("description", e.target.value)} rows={2} maxLength={500} />
        </Field>
        <div className="space-y-3">
          <p className="text-[13px] font-semibold">Goal</p>
          <Segmented
            label="Goal type"
            value={d.target_type}
            onChange={(v) => set("target_type", v)}
            options={[
              { value: "check", label: "Done / not done" },
              { value: "quantity", label: "Amount" },
            ]}
          />
          {d.target_type === "quantity" ? (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Target per day" type="number" min={0.1} step="any" value={d.target_value} onChange={(e) => set("target_value", e.target.value)} />
              <TextField label="Unit" value={d.unit} onChange={(e) => set("unit", e.target.value)} placeholder="pages, km, ml" maxLength={20} />
            </div>
          ) : null}
        </div>
        <WeekdayPicker value={d.weekdays} onChange={(v) => set("weekdays", v)} weekStart={profile.week_start} label="Scheduled days" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Preferred time" optional>
            <Input type="time" value={d.preferred_time} onChange={(e) => set("preferred_time", e.target.value)} />
          </Field>
          <TextField label="Tracking starts" type="date" value={d.start_date} onChange={(e) => set("start_date", e.target.value)} hint="Days before this never count" />
          <Field label="Status">
            <Select value={d.status} onChange={(e) => set("status", e.target.value as Habit["status"])}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
        </div>
        <Switch checked={d.reminder_enabled} onChange={(v) => set("reminder_enabled", v)} label="Remind me" description="At the preferred time on scheduled days, until it is marked done." />
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
