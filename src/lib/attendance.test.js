import { describe, expect, it } from "vitest";
import {
  allColumns,
  csvEscape,
  dayStats,
  ensureCodes,
  parseISO,
  presetRange,
  studentStats,
  toISO,
  visibleColumns,
  visibleStudents,
} from "./attendance.js";

function makeGroup(overrides = {}) {
  return {
    id: "g1",
    name: "Class A",
    year: 2026,
    weekdays: [1],
    students: [
      { id: "s1", name: "Ali", code: "123456", notes: "" },
      { id: "s2", name: "Sara", code: "654321", notes: "" },
    ],
    specialDays: [{ date: "2026-12-20", title: "Party" }],
    records: {
      s1: { "2026-12-07": "present" },
      s2: { "2026-12-07": "absent" },
    },
    ...overrides,
  };
}

describe("attendance helpers", () => {
  it("round-trips ISO dates", () => {
    const d = new Date(2026, 11, 7);
    expect(toISO(d)).toBe("2026-12-07");
    expect(parseISO("2026-12-07").getTime()).toBe(d.getTime());
  });

  it("builds sorted columns from weekdays and special days", () => {
    const cols = allColumns(makeGroup());
    expect(cols).toEqual([...cols].sort());
    expect(cols).toContain("2026-12-07");
    expect(cols).toContain("2026-12-20");
    expect(parseISO(cols[0]).getDay()).toBe(1);
  });

  it("filters columns by month and type", () => {
    const g = makeGroup();
    expect(visibleColumns(g, { month: "11", type: "all" })).toEqual([
      "2026-12-07",
      "2026-12-14",
      "2026-12-20",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(visibleColumns(g, { month: "all", type: "special" })).toEqual([
      "2026-12-20",
    ]);
    expect(visibleColumns(g, { month: "all", type: "regular" })).not.toContain(
      "2026-12-20",
    );
  });

  it("filters students by name or code", () => {
    const g = makeGroup();
    expect(visibleStudents(g, "sara").map((s) => s.id)).toEqual(["s2"]);
    expect(visibleStudents(g, "6543").map((s) => s.id)).toEqual(["s2"]);
    expect(visibleStudents(g, "")).toHaveLength(2);
  });

  it("computes per-student stats with unmarked counting as absent", () => {
    const [ali, sara] = studentStats(makeGroup(), ["2026-12-07", "2026-12-14"]);
    expect(ali.present).toBe(1);
    expect(ali.unmarked).toBe(1);
    expect(ali.pct).toBe(50);
    expect(ali.currentStreak).toBe(1);
    expect(sara.absent).toBe(1);
    expect(sara.unmarked).toBe(1);
    expect(sara.pct).toBe(0);
    expect(sara.status.key).toBe("risk");
  });

  it("computes per-day stats", () => {
    const [day] = dayStats(makeGroup(), ["2026-12-07"]);
    expect(day).toMatchObject({
      present: 1,
      absent: 1,
      unmarked: 0,
      total: 2,
      pct: 50,
    });
  });

  it("clamps preset ranges to the group bounds", () => {
    const g = makeGroup();
    const cols = allColumns(g);
    expect(presetRange("all", g)).toEqual({
      from: cols[0],
      to: cols[cols.length - 1],
    });
    const year = presetRange("year", g);
    expect(year.from >= cols[0] && year.to <= cols[cols.length - 1]).toBe(true);
  });

  it("generates unique codes for students without one", () => {
    const groups = [
      makeGroup({
        students: [{ id: "s3", name: "New", code: "", notes: "" }],
      }),
    ];
    expect(ensureCodes(groups)).toBe(true);
    expect(groups[0].students[0].code).toMatch(/^\d{6}$/);
    expect(ensureCodes(groups)).toBe(false);
  });

  it("escapes CSV values", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
  });
});
