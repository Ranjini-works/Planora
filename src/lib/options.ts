import type { Priority, TaskStatus } from "@/types/db";

export const PRIORITIES: { value: Priority; label: string; tone: string }[] = [
  { value: "low", label: "Low", tone: "neutral" },
  { value: "normal", label: "Normal", tone: "blue" },
  { value: "high", label: "High", tone: "peach" },
  { value: "urgent", label: "Urgent", tone: "rose" },
];

export const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: "not_started", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting", label: "Waiting" },
  { value: "done", label: "Done" },
  { value: "archived", label: "Archived" },
];

export const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "No reminder" },
  { value: "0", label: "At the time" },
  { value: "5", label: "5 minutes before" },
  { value: "15", label: "15 minutes before" },
  { value: "30", label: "30 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "180", label: "3 hours before" },
  { value: "1440", label: "1 day before" },
  { value: "2880", label: "2 days before" },
];

export const TONE_OPTIONS = [
  { value: "lavender", label: "Lavender" },
  { value: "sage", label: "Sage" },
  { value: "peach", label: "Peach" },
  { value: "butter", label: "Butter" },
  { value: "blue", label: "Blue" },
  { value: "rose", label: "Rose" },
  { value: "mint", label: "Mint" },
  { value: "neutral", label: "Neutral" },
];

export function priorityTone(p: Priority): string {
  return PRIORITIES.find((x) => x.value === p)?.tone ?? "neutral";
}

export function toNullableInt(v: string): number | null {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}
