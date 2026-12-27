import { addDays, eachDay, maxKey, minKey, weekdayOf, type DateKey } from "./dates";

export interface HabitLike {
  weekdays: number[];
  start_date: DateKey;
  target_type: "check" | "quantity";
  target_value: number | null;
}

export interface HabitLogLike {
  log_date: DateKey;
  value: number;
  completed: boolean;
}

export type LogMap = ReadonlyMap<DateKey, HabitLogLike>;

export function toLogMap(logs: ReadonlyArray<HabitLogLike>): Map<DateKey, HabitLogLike> {
  return new Map(logs.map((l) => [l.log_date, l]));
}

export function isScheduled(habit: HabitLike, day: DateKey): boolean {
  if (day < habit.start_date) return false;
  return habit.weekdays.includes(weekdayOf(day));
}

export function isLogComplete(habit: HabitLike, log: HabitLogLike | undefined): boolean {
  if (!log) return false;
  if (habit.target_type === "quantity" && habit.target_value) return log.value >= habit.target_value;
  return log.completed;
}

/**
 * Current streak = consecutive completed scheduled days ending today (or yesterday if today is not yet done).
 * Unscheduled days are skipped (they neither break nor extend the streak). Future days are never counted.
 * Completions on unscheduled days do not count.
 */
export function currentStreak(habit: HabitLike, logs: LogMap, today: DateKey): number {
  let streak = 0;
  let day = today;
  if (isScheduled(habit, today) && !isLogComplete(habit, logs.get(today))) day = addDays(today, -1);
  for (let i = 0; i < 3660; i += 1) {
    if (day < habit.start_date) break;
    if (isScheduled(habit, day)) {
      if (isLogComplete(habit, logs.get(day))) streak += 1;
      else break;
    }
    day = addDays(day, -1);
  }
  return streak;
}

export function bestStreak(habit: HabitLike, logs: LogMap, today: DateKey): number {
  if (today < habit.start_date) return 0;
  let best = 0;
  let run = 0;
  const from = maxKey(habit.start_date, addDays(today, -3660));
  for (const day of eachDay(from, today)) {
    if (!isScheduled(habit, day)) continue;
    if (isLogComplete(habit, logs.get(day))) {
      run += 1;
      best = Math.max(best, run);
    } else if (day !== today) {
      run = 0;
    }
  }
  return best;
}

export interface Completion {
  done: number;
  scheduled: number;
  percentage: number | null;
}

/**
 * Completion over [from, to], counting only scheduled days up to today.
 * Today counts in the denominator only once it is completed, so the day is not "missed" while still in progress.
 */
export function completionRate(habit: HabitLike, logs: LogMap, from: DateKey, to: DateKey, today: DateKey): Completion {
  const end = minKey(to, today);
  if (end < from) return { done: 0, scheduled: 0, percentage: null };
  let done = 0;
  let scheduled = 0;
  for (const day of eachDay(from, end)) {
    if (!isScheduled(habit, day)) continue;
    const complete = isLogComplete(habit, logs.get(day));
    if (day === today && !complete) continue;
    scheduled += 1;
    if (complete) done += 1;
  }
  return { done, scheduled, percentage: scheduled === 0 ? null : (done / scheduled) * 100 };
}

export type DayState = "done" | "missed" | "pending" | "future" | "unscheduled" | "partial";

export function dayState(habit: HabitLike, log: HabitLogLike | undefined, day: DateKey, today: DateKey): DayState {
  if (isLogComplete(habit, log)) return "done";
  if (day > today) return isScheduled(habit, day) ? "future" : "unscheduled";
  if (!isScheduled(habit, day)) return "unscheduled";
  if (log && log.value > 0) return "partial";
  return day === today ? "pending" : "missed";
}
