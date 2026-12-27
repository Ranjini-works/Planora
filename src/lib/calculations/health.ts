import type { DateKey } from "./dates";

export function waterTotal(logs: ReadonlyArray<{ amount_ml: number; log_date: DateKey }>, day: DateKey): number {
  return logs.reduce((sum, l) => (l.log_date === day ? sum + l.amount_ml : sum), 0);
}

export function progressPct(value: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(100, Math.max(0, (value / goal) * 100));
}

/** Duration between two `HH:MM` times; wake earlier than bed means the next day. */
export function sleepDurationMinutes(bed: string, wake: string): number {
  const [bh, bm] = bed.split(":").map(Number);
  const [wh, wm] = wake.split(":").map(Number);
  let mins = wh * 60 + wm - (bh * 60 + bm);
  if (mins <= 0) mins += 24 * 60;
  return mins;
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h === 0) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function dailyTotals<T extends { log_date: DateKey }>(rows: ReadonlyArray<T>, value: (r: T) => number): Map<DateKey, number> {
  const map = new Map<DateKey, number>();
  for (const r of rows) map.set(r.log_date, (map.get(r.log_date) ?? 0) + value(r));
  return map;
}
