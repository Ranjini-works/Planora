import { describe, expect, it } from "vitest";
import { attendanceStats, classesCanMiss, classesNeeded, projectedPercentage, type AttendanceStatus } from "../attendance";

const recs = (...s: AttendanceStatus[]) => s.map((status) => ({ status }));

describe("attendanceStats", () => {
  it("counts present / absent and ignores cancelled", () => {
    const s = attendanceStats(recs("present", "present", "absent", "cancelled", "cancelled"), { onDutyCountsAsPresent: true });
    expect(s.held).toBe(3);
    expect(s.attended).toBe(2);
    expect(s.cancelled).toBe(2);
    expect(s.percentage).toBeCloseTo(66.667, 2);
  });

  it("treats on duty as attended when configured", () => {
    const s = attendanceStats(recs("present", "on_duty", "absent", "absent"), { onDutyCountsAsPresent: true });
    expect(s.held).toBe(4);
    expect(s.attended).toBe(2);
    expect(s.percentage).toBe(50);
  });

  it("keeps on duty separate (excluded from held) when configured", () => {
    const s = attendanceStats(recs("present", "on_duty", "absent", "absent"), { onDutyCountsAsPresent: false });
    expect(s.held).toBe(3);
    expect(s.attended).toBe(1);
    expect(s.onDuty).toBe(1);
    expect(s.percentage).toBeCloseTo(33.333, 2);
  });

  it("returns null percentage with no counted classes; unmarked sessions are simply absent from input", () => {
    const s = attendanceStats(recs("cancelled"), { onDutyCountsAsPresent: true });
    expect(s.held).toBe(0);
    expect(s.percentage).toBeNull();
  });
});

describe("classesNeeded", () => {
  it("is zero when already at target", () => {
    expect(classesNeeded(15, 20, 75)).toBe(0);
  });

  it("solves the minimum consecutive classes", () => {
    // 10/20 = 50%. Need (10+n)/(20+n) >= .75 -> n >= 20
    expect(classesNeeded(10, 20, 75)).toBe(20);
    // 14/20 = 70%. (14+n)/(20+n) >= .75 -> n >= 4
    expect(classesNeeded(14, 20, 75)).toBe(4);
    expect(projectedPercentage(14, 20, 4, 0)).toBeCloseTo(75, 5);
    expect(projectedPercentage(14, 20, 3, 0)! < 75).toBe(true);
  });

  it("is impossible for 100% target after any absence", () => {
    expect(classesNeeded(9, 10, 100)).toBe(Number.POSITIVE_INFINITY);
  });

  it("handles no classes held", () => {
    expect(classesNeeded(0, 0, 75)).toBe(0);
  });
});

describe("classesCanMiss", () => {
  it("computes the safe bunk margin", () => {
    // 18/20 = 90%. 18/(20+k) >= .75 -> k <= 4
    expect(classesCanMiss(18, 20, 75)).toBe(4);
    expect(classesCanMiss(15, 20, 75)).toBe(0);
    expect(classesCanMiss(10, 20, 75)).toBe(0);
  });
});
