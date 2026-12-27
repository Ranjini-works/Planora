export type AttendanceStatus = "present" | "absent" | "on_duty" | "cancelled";

export interface AttendanceOptions {
  /** When true, On Duty counts as attended and held. When false it is excluded from both and reported separately. */
  onDutyCountsAsPresent: boolean;
}

export interface AttendanceStats {
  present: number;
  absent: number;
  onDuty: number;
  cancelled: number;
  /** Classes that count towards the percentage. Cancelled and unmarked sessions never count. */
  held: number;
  attended: number;
  /** null when no counted classes yet */
  percentage: number | null;
}

export function attendanceStats(records: ReadonlyArray<{ status: AttendanceStatus }>, options: AttendanceOptions): AttendanceStats {
  let present = 0;
  let absent = 0;
  let onDuty = 0;
  let cancelled = 0;
  for (const r of records) {
    if (r.status === "present") present += 1;
    else if (r.status === "absent") absent += 1;
    else if (r.status === "on_duty") onDuty += 1;
    else if (r.status === "cancelled") cancelled += 1;
  }
  const attended = present + (options.onDutyCountsAsPresent ? onDuty : 0);
  const held = present + absent + (options.onDutyCountsAsPresent ? onDuty : 0);
  return {
    present,
    absent,
    onDuty,
    cancelled,
    held,
    attended,
    percentage: held === 0 ? null : (attended / held) * 100,
  };
}

/**
 * Minimum consecutive classes to attend to reach `targetPct`.
 * Solves (attended + n) / (held + n) >= t  =>  n >= (t*held - attended) / (1 - t).
 * Returns Infinity when the target is unreachable (100% target with any absence).
 */
export function classesNeeded(attended: number, held: number, targetPct: number): number {
  const t = targetPct / 100;
  if (held === 0 || attended / held >= t) return 0;
  if (t >= 1) return Number.POSITIVE_INFINITY;
  // Integer arithmetic on percentages avoids float drift: n >= (T*held - 100*attended) / (100 - T)
  const numerator = targetPct * held - 100 * attended;
  const denominator = 100 - targetPct;
  return Math.max(0, Math.ceil(numerator / denominator - 1e-9));
}

/** How many classes can be missed in a row while staying at or above target. */
export function classesCanMiss(attended: number, held: number, targetPct: number): number {
  if (targetPct <= 0) return Number.POSITIVE_INFINITY;
  if (held === 0) return 0;
  // attended / (held + k) >= t  =>  k <= attended / t - held
  const k = Math.floor((100 * attended) / targetPct - held + 1e-9);
  return Math.max(0, k);
}

/** Projected percentage after attending `attend` and missing `miss` future classes. */
export function projectedPercentage(attended: number, held: number, attend: number, miss: number): number | null {
  const h = held + attend + miss;
  if (h === 0) return null;
  return ((attended + attend) / h) * 100;
}

export function roundPct(value: number | null, digits = 1): string {
  if (value === null || Number.isNaN(value)) return "–";
  const f = 10 ** digits;
  return `${(Math.round(value * f) / f).toFixed(digits)}%`;
}
