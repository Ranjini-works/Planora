"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, TextField } from "@/components/ui/field";
import { CheckSquare } from "@/components/ui/misc";
import { WeekdayPicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { PRIORITIES, REMINDER_OPTIONS, TASK_STATUSES, toNullableInt } from "@/lib/options";
import { parseTags } from "@/lib/utils";
import type { Priority, Task, TaskFreq, TaskList, TaskStatus } from "@/types/db";

export interface TaskDraft {
  title: string;
  description: string;
  due_date: string;
  due_time: string;
  priority: Priority;
  status: TaskStatus;
  list_id: string;
  category: string;
  tags: string;
  waiting_on: string;
  follow_up_date: string;
  recurrence_freq: TaskFreq;
  recurrence_interval: number;
  recurrence_weekdays: number[];
  recurrence_until: string;
  reminder: string;
}

function toDraft(task: Partial<Task> | undefined): TaskDraft {
  return {
    title: task?.title ?? "",
    description: task?.description ?? "",
    due_date: task?.due_date ?? "",
    due_time: task?.due_time?.slice(0, 5) ?? "",
    priority: task?.priority ?? "normal",
    status: task?.status ?? "not_started",
    list_id: task?.list_id ?? "",
    category: task?.category ?? "",
    tags: (task?.tags ?? []).join(", "),
    waiting_on: task?.waiting_on ?? "",
    follow_up_date: task?.follow_up_date ?? "",
    recurrence_freq: task?.recurrence_freq ?? "none",
    recurrence_interval: task?.recurrence_interval ?? 1,
    recurrence_weekdays: task?.recurrence_weekdays ?? [],
    recurrence_until: task?.recurrence_until ?? "",
    reminder: task?.reminder_minutes_before == null ? "" : String(task.reminder_minutes_before),
  };
}

export function draftToRow(d: TaskDraft): Partial<Task> {
  const status = d.waiting_on.trim() && d.status === "not_started" ? "waiting" : d.status;
  return {
    title: d.title.trim().slice(0, 300),
    description: d.description.trim() || null,
    due_date: d.due_date || null,
    due_time: d.due_date && d.due_time ? d.due_time : null,
    priority: d.priority,
    status,
    completed_at: status === "done" ? new Date().toISOString() : null,
    list_id: d.list_id || null,
    category: d.category.trim() || null,
    tags: parseTags(d.tags),
    waiting_on: d.waiting_on.trim() || null,
    follow_up_date: d.follow_up_date || null,
    recurrence_freq: d.due_date ? d.recurrence_freq : "none",
    recurrence_interval: Math.max(1, Math.min(365, Number(d.recurrence_interval) || 1)),
    recurrence_weekdays: d.recurrence_freq === "custom" ? d.recurrence_weekdays : [],
    recurrence_until: d.recurrence_until || null,
    reminder_minutes_before: d.due_date ? toNullableInt(d.reminder) : null,
  };
}

export function TaskFormDialog({
  open,
  onClose,
  task,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: Partial<Task>;
}) {
  const { profile } = useProfile();
  const { today } = useNow();
  const toast = useToast();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<Task>("tasks");
  const { data: lists = [] } = useRows<TaskList[]>(["task_lists"], (sb) => sb.from("task_lists").select("*").eq("archived", false).order("position"));
  const [draft, setDraft] = useState<TaskDraft>(() => toDraft(task ?? defaults));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(toDraft(task ?? defaults));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const set = <K extends keyof TaskDraft>(k: K, v: TaskDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return setError("Give the task a title");
    if (draft.recurrence_freq === "custom" && draft.recurrence_weekdays.length === 0) return setError("Pick at least one day to repeat on");
    if (draft.recurrence_freq !== "none" && !draft.due_date) return setError("Recurring tasks need a due date");
    const row = draftToRow(draft);
    if (task) {
      await update.mutateAsync({ id: task.id, ...row });
      toast.success("Task updated");
    } else {
      await insert.mutateAsync({ ...row, parent_id: defaults?.parent_id ?? null });
      toast.success("Task added");
    }
    onClose();
  }

  async function onDelete() {
    if (!task) return;
    if (!(await confirm({ title: "Delete this task?", message: "The task and its subtasks will be permanently deleted." }))) return;
    await remove.mutateAsync(task.id);
    toast.success("Task deleted");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={task ? "Edit task" : "New task"}
      size="lg"
      footer={
        <>
          {task ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={onDelete}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="task-form" loading={insert.isPending || update.isPending}>
            {task ? "Save" : "Add task"}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <TextField label="Title" value={draft.title} onChange={(e) => set("title", e.target.value)} autoFocus required maxLength={300} placeholder="What needs doing?" />
        <Field label="Description" optional>
          <Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} rows={2} maxLength={10000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Due date" optional>
              <Input type="date" value={draft.due_date} onChange={(e) => set("due_date", e.target.value)} />
            </Field>
            <Field label="Time" optional>
              <Input type="time" value={draft.due_time} disabled={!draft.due_date} onChange={(e) => set("due_time", e.target.value)} className="w-[120px]" />
            </Field>
          </div>
          <div className="flex items-end gap-1.5">
            {[
              ["Today", today],
              ["Tomorrow", new Date(new Date(today + "T12:00:00Z").getTime() + 86400000).toISOString().slice(0, 10)],
            ].map(([label, value]) => (
              <Button key={label} size="sm" variant={draft.due_date === value ? "primary" : "secondary"} onClick={() => set("due_date", value)}>
                {label}
              </Button>
            ))}
            {draft.due_date ? (
              <Button size="sm" variant="ghost" onClick={() => set("due_date", "")} aria-label="Clear due date">
                <X className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
          <Field label="Priority">
            <Select value={draft.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={draft.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
              {TASK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="List">
            <Select value={draft.list_id} onChange={(e) => set("list_id", e.target.value)}>
              <option value="">No list</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <TextField label="Category" value={draft.category} onChange={(e) => set("category", e.target.value)} maxLength={60} optional placeholder="e.g. Home" />
          <TextField label="Tags" value={draft.tags} onChange={(e) => set("tags", e.target.value)} optional placeholder="comma, separated" className="sm:col-span-2" />
          <Field label="Reminder" hint={!draft.due_date ? "Set a due date to add a reminder" : undefined}>
            <Select value={draft.reminder} onChange={(e) => set("reminder", e.target.value)} disabled={!draft.due_date}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Repeat" hint={!draft.due_date ? "Needs a due date" : undefined}>
            <Select value={draft.recurrence_freq} onChange={(e) => set("recurrence_freq", e.target.value as TaskFreq)} disabled={!draft.due_date}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Every weekday (Mon–Fri)</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Specific weekdays</option>
            </Select>
          </Field>
        </div>
        {draft.recurrence_freq !== "none" && draft.due_date ? (
          <div className="space-y-3 rounded-2xl bg-surface-soft p-4">
            {draft.recurrence_freq === "custom" ? (
              <WeekdayPicker value={draft.recurrence_weekdays} onChange={(v) => set("recurrence_weekdays", v)} weekStart={profile.week_start} label="Repeat on" />
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              {["daily", "weekly", "monthly"].includes(draft.recurrence_freq) ? (
                <TextField
                  label={`Every how many ${draft.recurrence_freq === "daily" ? "days" : draft.recurrence_freq === "weekly" ? "weeks" : "months"}`}
                  type="number"
                  min={1}
                  max={365}
                  value={draft.recurrence_interval}
                  onChange={(e) => set("recurrence_interval", Number(e.target.value))}
                />
              ) : null}
              <TextField label="Ends on" type="date" value={draft.recurrence_until} onChange={(e) => set("recurrence_until", e.target.value)} optional />
            </div>
          </div>
        ) : null}
        <div className="grid gap-4 rounded-2xl border border-dashed border-line-strong p-4 sm:grid-cols-2">
          <TextField
            label="Waiting on"
            value={draft.waiting_on}
            onChange={(e) => set("waiting_on", e.target.value)}
            optional
            maxLength={120}
            placeholder="Person or company"
            hint="Shows in “Waiting on others”"
          />
          <TextField label="Follow up on" type="date" value={draft.follow_up_date} onChange={(e) => set("follow_up_date", e.target.value)} optional />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
      {task ? <Subtasks parent={task} /> : null}
    </Dialog>
  );
}

function Subtasks({ parent }: { parent: Task }) {
  const { insert, update, remove } = useTable<Task>("tasks");
  const { data: subs = [] } = useRows<Task[]>(["tasks", "subtasks", parent.id], (sb) =>
    sb.from("tasks").select("*").eq("parent_id", parent.id).order("position").order("created_at"),
  );
  const [title, setTitle] = useState("");

  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="text-emph mb-2">
        Checklist <span className="text-sm font-medium text-muted">{subs.filter((s) => s.status === "done").length}/{subs.length}</span>
      </p>
      <ul className="space-y-1.5">
        {subs.map((s) => (
          <li key={s.id} className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-soft">
            <CheckSquare
              checked={s.status === "done"}
              label={s.title}
              onToggle={() =>
                update.mutate({ id: s.id, status: s.status === "done" ? "not_started" : "done", completed_at: s.status === "done" ? null : new Date().toISOString() })
              }
            />
            <span className={s.status === "done" ? "flex-1 text-muted line-through" : "flex-1"}>{s.title}</span>
            <button
              type="button"
              aria-label={`Remove ${s.title}`}
              onClick={() => remove.mutate(s.id)}
              className="rounded-lg p-1 text-muted opacity-60 hover:bg-black/5 hover:text-danger group-hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          await insert.mutateAsync({ title: title.trim(), parent_id: parent.id, list_id: parent.list_id, position: subs.length });
          setTitle("");
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a checklist item" aria-label="New checklist item" maxLength={300} />
        <Button type="submit" size="icon" aria-label="Add checklist item">
          <Plus className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
