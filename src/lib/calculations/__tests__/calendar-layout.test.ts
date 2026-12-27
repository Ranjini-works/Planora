import { describe, expect, it } from "vitest";
import { layoutDay } from "../calendar-layout";

describe("layoutDay", () => {
  it("keeps non-overlapping items full width", () => {
    const r = layoutDay([
      { key: "a", start: 60, end: 120 },
      { key: "b", start: 120, end: 180 },
    ]);
    expect(r.get("a")).toMatchObject({ column: 0, columns: 1 });
    expect(r.get("b")).toMatchObject({ column: 0, columns: 1 });
  });

  it("places overlapping items side by side", () => {
    const r = layoutDay([
      { key: "a", start: 60, end: 180 },
      { key: "b", start: 90, end: 150 },
      { key: "c", start: 160, end: 200 },
    ]);
    expect(r.get("a")!.columns).toBe(2);
    expect(r.get("b")!.column).toBe(1);
    // c reuses column 1 after b ends
    expect(r.get("c")!.column).toBe(1);
    expect(new Set([...r.values()].map((p) => `${p.column}`)).size).toBe(2);
  });

  it("never drops an item", () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ key: String(i), start: 600, end: 660 }));
    const r = layoutDay(items);
    expect(r.size).toBe(5);
    expect(new Set([...r.values()].map((p) => p.column)).size).toBe(5);
  });
});
