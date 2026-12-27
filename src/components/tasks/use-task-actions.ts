"use client";

import { useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { nextTaskDueDate } from "@/lib/calculations/recurrence";
import { errorMessage } from "@/lib/utils";
import type { Task } from "@/types/db";

/** Completing / reopening tasks, including creating the next occurrence of recurring tasks with undo. */
export function useTaskActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => qc.invalidateQueries({ queryKey: ["tasks"] });

  async function setStatus(task: Task, status: Task["status"]) {
    const sb = getSupabase();
    // Optimistic update so dashboard counts and lists change instantly; rolled back on error.
    const snapshots = qc.getQueriesData<Task[]>({ queryKey: ["tasks"] });
    qc.setQueriesData<Task[]>({ queryKey: ["tasks"] }, (rows) =>
      Array.isArray(rows) ? rows.map((r) => (r.id === task.id ? { ...r, status, completed_at: status === "done" ? new Date().toISOString() : null } : r)) : rows,
    );
    const { error } = await sb
      .from("tasks")
      .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
      .eq("id", task.id);
    if (error) {
      snapshots.forEach(([key, value]) => qc.setQueryData(key, value));
      toast.error(errorMessage(error));
      return false;
    }
    return true;
  }

  async function toggle(task: Task) {
    if (task.status === "done") {
      if (await setStatus(task, "not_started")) refresh();
      return;
    }
    if (!(await setStatus(task, "done"))) return;

    let createdId: string | null = null;
    if (task.recurrence_freq !== "none" && task.due_date && !task.parent_id) {
      const next = nextTaskDueDate(task.due_date, task.recurrence_freq, task.recurrence_interval, task.recurrence_weekdays, task.recurrence_until);
      if (next) {
        const { data, error } = await getSupabase()
          .from("tasks")
          .insert({
            list_id: task.list_id,
            title: task.title,
            description: task.description,
            due_date: next,
            due_time: task.due_time,
            priority: task.priority,
            category: task.category,
            tags: task.tags,
            waiting_on: task.waiting_on,
            recurrence_freq: task.recurrence_freq,
            recurrence_interval: task.recurrence_interval,
            recurrence_weekdays: task.recurrence_weekdays,
            recurrence_until: task.recurrence_until,
            reminder_minutes_before: task.reminder_minutes_before,
          })
          .select("id")
          .single();
        if (error) toast.error(errorMessage(error));
        createdId = data?.id ?? null;
      }
    }
    refresh();
    toast.success(createdId ? "Done. Next one scheduled." : "Task completed", {
      label: "Undo",
      onClick: async () => {
        await getSupabase().from("tasks").update({ status: task.status, completed_at: null }).eq("id", task.id);
        if (createdId) await getSupabase().from("tasks").delete().eq("id", createdId);
        refresh();
      },
    });
  }

  return { toggle, setStatus: async (t: Task, s: Task["status"]) => { if (await setStatus(t, s)) refresh(); } };
}
