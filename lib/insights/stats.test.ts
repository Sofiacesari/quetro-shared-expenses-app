import { describe, expect, it } from "vitest";
import { chartMonths, computeStats, percentages, periodStart, type StatExpense } from "./stats";

const e = (
  date: string,
  amount: number,
  myShare: number,
  category: StatExpense["category"] = "food",
  groupId = "g1",
) => ({
  date,
  amount,
  myShare,
  category,
  groupId,
});

describe("periods", () => {
  it("starts each period on the right day", () => {
    expect(periodStart("month", "2026-12-20")).toBe("2026-12-01");
    expect(periodStart("3months", "2026-12-20")).toBe("2026-10-01");
    expect(periodStart("3months", "2026-02-10")).toBe("2025-12-01");
    expect(periodStart("year", "2026-12-20")).toBe("2026-01-01");
  });
  it("charts the last 6 months, or this year so far", () => {
    expect(chartMonths("month", "2026-03-05")).toEqual([
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    expect(chartMonths("year", "2026-03-05")).toEqual(["2026-01", "2026-02", "2026-03"]);
  });
});

describe("computeStats", () => {
  const list = [
    e("2026-12-02", 2000_00, 1000_00, "groceries", "couple"),
    e("2026-12-15", 9000_00, 3000_00, "travel", "trip"),
    e("2026-12-18", 500_00, 0, "food", "trip"), // I wasn't in it
    e("2026-11-30", 1000_00, 500_00, "groceries", "couple"),
    e("2026-06-01", 700_00, 700_00, "home", "couple"), // outside the 6-month chart
    e("2027-01-03", 100_00, 50_00, "food", "couple"), // after this month: not in totals
  ];

  it("counts only my share by default, in this period", () => {
    const s = computeStats(list, "month", "2026-12-20", "mine");
    expect(s.total).toBe(4000_00);
    expect(s.count).toBe(2);
    expect(s.byCategory).toEqual([
      { key: "travel", amount: 3000_00 },
      { key: "groceries", amount: 1000_00 },
    ]);
    expect(s.byGroup).toEqual([
      { id: "trip", amount: 3000_00 },
      { id: "couple", amount: 1000_00 },
    ]);
  });

  it("can count whole expenses (group total)", () => {
    const s = computeStats(list, "month", "2026-12-20", "total");
    expect(s.total).toBe(11500_00);
    expect(s.count).toBe(3);
  });

  it("fills the month chart with zeros and ignores months outside it", () => {
    const s = computeStats(list, "3months", "2026-12-20", "mine");
    expect(s.total).toBe(4500_00);
    expect(s.byMonth).toEqual([
      { month: "2026-07", amount: 0 },
      { month: "2026-08", amount: 0 },
      { month: "2026-09", amount: 0 },
      { month: "2026-10", amount: 0 },
      { month: "2026-11", amount: 500_00 },
      { month: "2026-12", amount: 4000_00 },
    ]);
  });

  it("this year includes June", () => {
    expect(computeStats(list, "year", "2026-12-20", "mine").total).toBe(5200_00);
  });

  it("the month bars add up to the period total for this year", () => {
    const s = computeStats(list, "year", "2026-12-20", "mine");
    expect(s.byMonth.reduce((a, m) => a + m.amount, 0)).toBe(s.total);
  });
});

describe("percentages", () => {
  it("always adds up to 100", () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([3000, 1000])).toEqual([75, 25]);
    expect(percentages([0, 0])).toEqual([0, 0]);
    for (const xs of [
      [7, 13, 29, 51],
      [1, 2, 3, 4, 5, 6, 7],
      [999, 1],
    ]) {
      expect(percentages(xs).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });
});
