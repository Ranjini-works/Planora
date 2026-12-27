"use client";

import { CalendarClock, Repeat, Bell, Hourglass } from "lucide-react";
import { CheckSquare, Badge } from "@/components/ui/misc";
import { fmt, formatTime } from "@/lib/format";
import { priorityTone } from "@/lib/options";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/db";

export function dueLabel(task: Task, today: string): { text: string; overdue: boolean } | null {
  if (!task.due_date) return null;
  const overdue = task.status !== "done" && task.due_date < today;
  const tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  let text = task.due_date === today ? "Today" : task.due_date === tomorrow ? "Tomorrow" : fmt.short(task.due_date);
  if (task.due_time) text += ` · ${formatTime(task.due_time)}`;
  return { text, overdue };
}

export function TaskItem({
  task,
  today,
  onToggle,
  onOpen,
  listName,
  subCount,
  compact,
}: {
  task: Task;
  today: string;
  onToggle: () => void;
  onOpen: () => void;
  listName?: string;
  subCount?: { done: number; total: number };
  compact?: boolean;
}) {
  const due = dueLabel(task, today);
  const done = task.status === "done";
  return (
    <li
      className={cn(
        "group flex min-w-0 items-center gap-3 rounded-[14px] border border-line bg-white transition-shadow hover:shadow-card",
        "border-l-[3px] border-l-[#cfc6ba]",
        compact ? "px-3 py-2.5" : "px-4 py-3",
        task.priority === "urgent" && !done && "border-l-rose-strong",
        task.priority === "high" && !done && "border-l-peach-strong",
      )}
    >
      <CheckSquare checked={done} onToggle={onToggle} label={`${done ? "Reopen" : "Complete"} ${task.title}`} />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn("block truncate text-[15px]", done && "text-muted line-through decoration-[1.5px]")}>{task.title}</span>
        {!compact || due || task.waiting_on ? (
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
            {due ? (
              <span className={cn("inline-flex items-center gap-1", due.overdue && "font-semibold text-danger")}>
                <CalendarClock className="h-3.5 w-3.5" /> {due.overdue ? `Overdue · ${due.text}` : due.text}
              </span>
            ) : null}
            {task.waiting_on ? (
              <span className="inline-flex items-center gap-1">
                <Hourglass className="h-3.5 w-3.5" /> {task.waiting_on}
              </span>
            ) : null}
            {task.recurrence_freq !== "none" ? <Repeat className="h-3.5 w-3.5" aria-label="Repeats" /> : null}
            {task.reminder_minutes_before != null ? <Bell className="h-3.5 w-3.5" aria-label="Has reminder" /> : null}
            {subCount && subCount.total ? (
              <span>
                {subCount.done}/{subCount.total} steps
              </span>
            ) : null}
            {!compact && listName ? <span>{listName}</span> : null}
            {!compact && task.tags.length ? <span>#{task.tags.join(" #")}</span> : null}
          </span>
        ) : null}
      </button>
      {!compact && task.priority !== "normal" && !done ? <Badge tone={priorityTone(task.priority)} className="hidden capitalize sm:inline-flex">{task.priority}</Badge> : null}
      {!compact && (task.priority === "urgent" || task.priority === "high") && !done ? (
        <span className={cn("h-2 w-2 shrink-0 rounded-full sm:hidden", task.priority === "urgent" ? "bg-rose-strong" : "bg-peach-strong")} aria-label={`${task.priority} priority`} />
      ) : null}
    </li>
  );
}
