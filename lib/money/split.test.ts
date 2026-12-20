import { describe, expect, it } from "vitest";
import { orderParticipants, remainingToAssign, splitEqual, splitPercent } from "./split";

const total = (shares: { amount: number }[]) => shares.reduce((s, x) => s + x.amount, 0);

describe("orderParticipants", () => {
  it("puts the payer first when participating", () => {
    expect(orderParticipants("b", ["a", "b", "c"])).toEqual(["b", "a", "c"]);
    expect(orderParticipants("z", ["a", "b"])).toEqual(["a", "b"]);
  });
});

describe("splitEqual", () => {
  it("$10.00 among 3: the payer absorbs the extra cent", () => {
    expect(splitEqual(1000, ["sofi", "mateo", "lucia"]).map((s) => s.amount)).toEqual([334, 333, 333]);
  });

  it("$2,000 between a couple", () => {
    expect(splitEqual(200000, ["sofi", "mateo"]).map((s) => s.amount)).toEqual([100000, 100000]);
  });

  it("always sums exactly and differs by at most 1 cent (random)", () => {
    for (let i = 0; i < 5000; i++) {
      const amount = 1 + Math.floor(Math.random() * 10_000_000);
      const n = 1 + Math.floor(Math.random() * 10);
      const shares = splitEqual(
        amount,
        Array.from({ length: n }, (_, k) => `m${k}`),
      );
      const amounts = shares.map((s) => s.amount);
      expect(total(shares)).toBe(amount);
      expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThanOrEqual(1);
    }
  });
});

describe("splitPercent", () => {
  it("$10.01 at 50/50: the leftover cent goes to the first (payer)", () => {
    const shares = splitPercent(1001, [
      { memberId: "sofi", bp: 5000 },
      { memberId: "mateo", bp: 5000 },
    ]);
    expect(shares.map((s) => s.amount)).toEqual([501, 500]);
  });

  it("33.33 / 33.33 / 33.34 of $100", () => {
    const shares = splitPercent(10000, [
      { memberId: "a", bp: 3333 },
      { memberId: "b", bp: 3333 },
      { memberId: "c", bp: 3334 },
    ]);
    expect(shares.map((s) => s.amount)).toEqual([3333, 3333, 3334]);
  });

  it("always sums exactly (random)", () => {
    for (let i = 0; i < 5000; i++) {
      const amount = 1 + Math.floor(Math.random() * 10_000_000);
      const n = 1 + Math.floor(Math.random() * 6);
      const cuts = Array.from({ length: n - 1 }, () => Math.floor(Math.random() * 10001)).sort(
        (a, b) => a - b,
      );
      const bps = [...cuts, 10000].map((c, k) => c - (k === 0 ? 0 : cuts[k - 1]));
      const shares = splitPercent(
        amount,
        bps.map((bp, k) => ({ memberId: `m${k}`, bp })),
      );
      expect(total(shares)).toBe(amount);
      shares.forEach((s, k) => expect(Math.abs(s.amount - (amount * bps[k]) / 10000)).toBeLessThan(1 + 1e-9));
    }
  });
});

describe("remainingToAssign", () => {
  it("reports what is left or over", () => {
    expect(remainingToAssign(1000, [400, 500])).toBe(100);
    expect(remainingToAssign(1000, [600, 500])).toBe(-100);
  });
});
