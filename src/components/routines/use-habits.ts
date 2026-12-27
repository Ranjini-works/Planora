"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useRows } from "@/lib/data/hooks";
import { useToast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/utils";
import type { Habit, HabitLog } from "@/types/db";

export function useHabits(includeArchived = false) {
  return useRows<Habit[]>(["habits", includeArchived ? "all" : "live"], (sb) => {
    const q = sb.from("habits").select("*").order("position").order("created_at");
    return includeArchived ? q : q.neq("status", "archived");
  });
}

export function useHabitLogs(from: string, to: string) {
  const q = useRows<HabitLog[]>(["habit_logs", from, to], (sb) => sb.from("habit_logs").select("*").gte("log_date", from).lte("log_date", to).limit(10000));
  const byHabit = useMemo(() => {
    const map = new Map<string, Map<string, HabitLog>>();
    for (const l of q.data ?? []) {
      const m = map.get(l.habit_id) ?? new Map<string, HabitLog>();
      m.set(l.log_date, l);
      map.set(l.habit_id, m);
    }
    return map;
  }, [q.data]);
  return { ...q, byHabit };
}

/** Marks a habit for a date. Optimistic so one-tap completion feels instant; rolls back on error. */
export function useHabitLogActions() {
  const qc = useQueryClient();
  const toast = useToast();

  function patchCache(habitId: string, date: string, next: Partial<HabitLog> | null) {
    qc.setQueriesData<HabitLog[]>({ queryKey: ["habit_logs"] }, (rows) => {
      if (!Array.isArray(rows)) return rows;
      const without = rows.filter((r) => !(r.habit_id === habitId && r.log_date === date));
      if (!next) return without;
      const existing = rows.find((r) => r.habit_id === habitId && r.log_date === date);
      return [...without, { id: existing?.id ?? `tmp-${habitId}-${date}`, habit_id: habitId, log_date: date, value: 1, completed: true, note: null, ...existing, ...next } as HabitLog];
    });
  }

  async function setLog(habit: Habit, date: string, next: { value: number; completed: boolean; note?: string | null } | null) {
    const snapshots = qc.getQueriesData<HabitLog[]>({ queryKey: ["habit_logs"] });
    patchCache(habit.id, date, next);
    const sb = getSupabase();
    const { error } = next
      ? await sb.from("habit_logs").upsert({ habit_id: habit.id, log_date: date, ...next }, { onConflict: "habit_id,log_date" })
      : await sb.from("habit_logs").delete().eq("habit_id", habit.id).eq("log_date", date);
    if (error) {
      snapshots.forEach(([k, v]) => qc.setQueryData(k, v));
      toast.error(errorMessage(error));
      return;
    }
    qc.invalidateQueries({ queryKey: ["habit_logs"] });
  }

  async function toggle(habit: Habit, date: string, current: HabitLog | undefined) {
    const done = habit.target_type === "quantity" && habit.target_value ? (current?.value ?? 0) >= habit.target_value : !!current?.completed;
    if (done) await setLog(habit, date, null);
    else await setLog(habit, date, { value: habit.target_type === "quantity" ? habit.target_value ?? 1 : 1, completed: true, note: current?.note ?? null });
  }

  return { toggle, setLog };
}
