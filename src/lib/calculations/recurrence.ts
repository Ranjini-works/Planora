import { addDays, addMonthsClamped, diffDays, eachDay, keyToParts, maxKey, minKey, weekdayOf, type DateKey } from "./dates";

export type EventFreq = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface RecurrenceRule {
  freq: EventFreq;
  interval: number;
  weekdays: number[];
  until: DateKey | null;
  exdates: DateKey[];
}

/**
 * Does a recurring series that starts on `start` occur on `day`?
 * Must stay identical to public.bloom_event_occurs_on in the SQL migration (Sunday-based week index).
 */
export function occursOn(start: DateKey, rule: RecurrenceRule, day: DateKey): boolean {
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  if (day < start) return false;
  if (rule.until && day > rule.until) return false;
  if (rule.exdates.includes(day)) return false;
  switch (rule.freq) {
    case "none":
      return day === start;
    case "daily":
      return diffDays(day, start) % interval === 0;
    case "weekly": {
      const weekdays = rule.weekdays.length ? rule.weekdays : [weekdayOf(start)];
      if (!weekdays.includes(weekdayOf(day))) return false;
      const weekStartDay = addDays(day, -weekdayOf(day));
      const weekStartSeries = addDays(start, -weekdayOf(start));
      const weekDiff = diffDays(weekStartDay, weekStartSeries) / 7;
      return weekDiff % interval === 0;
    }
    case "monthly": {
      const s = keyToParts(start);
      const d = keyToParts(day);
      if (s.d !== d.d) return false;
      const months = (d.y - s.y) * 12 + (d.m - s.m);
      return months % interval === 0;
    }
    case "yearly": {
      const s = keyToParts(start);
      const d = keyToParts(day);
      if (s.d !== d.d || s.m !== d.m) return false;
      return (d.y - s.y) % interval === 0;
    }
    default:
      return false;
  }
}

/** All occurrence dates of a series within [from, to] (inclusive). Capped for safety. */
export function expandOccurrences(start: DateKey, rule: RecurrenceRule, from: DateKey, to: DateKey, cap = 1000): DateKey[] {
  if (rule.freq === "none") return start >= from && start <= to ? [start] : [];
  const lo = maxKey(from, start);
  const hi = rule.until ? minKey(to, rule.until) : to;
  if (hi < lo) return [];
  const out: DateKey[] = [];
  for (const day of eachDay(lo, hi)) {
    if (occursOn(start, rule, day)) {
      out.push(day);
      if (out.length >= cap) break;
    }
  }
  return out;
}

/** Converts "ends after N occurrences" into an inclusive until date. */
export function untilFromCount(start: DateKey, rule: Omit<RecurrenceRule, "until" | "exdates">, count: number): DateKey {
  const n = Math.max(1, Math.floor(count));
  const full: RecurrenceRule = { ...rule, until: null, exdates: [] };
  if (rule.freq === "none") return start;
  let found = 0;
  let day = start;
  // Upper bound: yearly with interval 365 could be far away; 50 years max.
  for (let i = 0; i < 366 * 50; i += 1) {
    if (occursOn(start, full, day)) {
      found += 1;
      if (found === n) return day;
    }
    day = addDays(day, 1);
  }
  return day;
}

export type TaskFreq = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "custom";

/** Next due date after completing a recurring task, or null when the series has ended. */
export function nextTaskDueDate(
  due: DateKey,
  freq: TaskFreq,
  interval: number,
  weekdays: number[],
  until: DateKey | null,
): DateKey | null {
  const step = Math.max(1, Math.floor(interval || 1));
  let next: DateKey | null = null;
  switch (freq) {
    case "none":
      return null;
    case "daily":
      next = addDays(due, step);
      break;
    case "weekly":
      next = addDays(due, 7 * step);
      break;
    case "monthly":
      next = addMonthsClamped(due, step);
      break;
    case "weekdays":
    case "custom": {
      const days = freq === "weekdays" ? [1, 2, 3, 4, 5] : weekdays;
      if (!days.length) return null;
      let cursor = addDays(due, 1);
      for (let i = 0; i < 14; i += 1) {
        if (days.includes(weekdayOf(cursor))) {
          next = cursor;
          break;
        }
        cursor = addDays(cursor, 1);
      }
      break;
    }
  }
  if (!next) return null;
  if (until && next > until) return null;
  return next;
}
