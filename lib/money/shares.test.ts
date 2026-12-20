import { describe, expect, it } from "vitest";
import { splitRows, computeShares } from "./shares";
import { MAX_AMOUNT } from "./errors";

const members = ["sofi", "mateo", "lucia", "tomi"]; // join order

describe("computeShares — equal", () => {
  it("payer and participants are independent: Sofi pays, the other three share", () => {
    const r = computeShares(
      120000,
      "sofi",
      { method: "equal", participants: ["mateo", "lucia", "tomi"] },
      members,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        shares: [
          { memberId: "mateo", amount: 40000 },
          { memberId: "lucia", amount: 40000 },
          { memberId: "tomi", amount: 40000 },
        ],
        percentBp: undefined,
        warnings: [],
      },
    });
  });

  it("rounding follows payer first, then JOIN order — not the order the form sent", () => {
    const r = computeShares(
      1000,
      "lucia",
      { method: "equal", participants: ["tomi", "sofi", "lucia"] },
      members,
    );
    expect(r.ok && r.value.shares).toEqual([
      { memberId: "lucia", amount: 334 },
      { memberId: "sofi", amount: 333 },
      { memberId: "tomi", amount: 333 },
    ]);
  });

  it("drops people whose share rounds to 0 (1 cent among 3)", () => {
    const r = computeShares(
      1,
      "sofi",
      { method: "equal", participants: ["sofi", "mateo", "lucia"] },
      members,
    );
    expect(r.ok && r.value.shares).toEqual([{ memberId: "sofi", amount: 1 }]);
  });

  it("warns when only the payer is involved", () => {
    const r = computeShares(5000, "sofi", { method: "equal", participants: ["sofi"] }, members);
    expect(r.ok && r.value.warnings).toEqual(["no-effect"]);
  });

  it("needs at least one participant", () => {
    expect(computeShares(5000, "sofi", { method: "equal", participants: [] }, members)).toEqual({
      ok: false,
      error: { code: "no-participants" },
    });
  });
});

describe("computeShares — exact", () => {
  it("accepts amounts that add up exactly, dropping zeros", () => {
    const r = computeShares(
      200000,
      "sofi",
      { method: "exact", amounts: { sofi: 0, mateo: 150000, lucia: 50000 } },
      members,
    );
    expect(r.ok && r.value.shares).toEqual([
      { memberId: "mateo", amount: 150000 },
      { memberId: "lucia", amount: 50000 },
    ]);
  });

  it("reports how much is left or over", () => {
    expect(
      computeShares(1000, "sofi", { method: "exact", amounts: { sofi: 400, mateo: 500 } }, members),
    ).toEqual({
      ok: false,
      error: { code: "exact-mismatch", remaining: 100 },
    });
    expect(
      computeShares(1000, "sofi", { method: "exact", amounts: { sofi: 600, mateo: 500 } }, members),
    ).toEqual({
      ok: false,
      error: { code: "exact-mismatch", remaining: -100 },
    });
  });

  it("rejects negative or fractional amounts", () => {
    expect(
      computeShares(1000, "sofi", { method: "exact", amounts: { sofi: 1100, mateo: -100 } }, members).ok,
    ).toBe(false);
    expect(
      computeShares(1000, "sofi", { method: "exact", amounts: { sofi: 999.5, mateo: 0.5 } }, members).ok,
    ).toBe(false);
  });

  it("all zeros means nobody shares", () => {
    expect(computeShares(1000, "sofi", { method: "exact", amounts: { sofi: 0 } }, members).ok).toBe(false);
  });
});

describe("computeShares — percent", () => {
  it("splits by basis points and keeps what was entered", () => {
    const r = computeShares(
      10000,
      "sofi",
      { method: "percent", percents: { sofi: 3334, mateo: 3333, lucia: 3333 } },
      members,
    );
    expect(r.ok && r.value).toEqual({
      shares: [
        { memberId: "sofi", amount: 3334 },
        { memberId: "mateo", amount: 3333 },
        { memberId: "lucia", amount: 3333 },
      ],
      percentBp: { sofi: 3334, mateo: 3333, lucia: 3333 },
      warnings: [],
    });
  });

  it("must total exactly 100%", () => {
    expect(
      computeShares(10000, "sofi", { method: "percent", percents: { sofi: 5000, mateo: 4999 } }, members),
    ).toEqual({
      ok: false,
      error: { code: "percent-mismatch", remainingBp: 1 },
    });
  });

  it("0% participants are dropped", () => {
    const r = computeShares(
      10000,
      "sofi",
      { method: "percent", percents: { sofi: 10000, mateo: 0 } },
      members,
    );
    expect(r.ok && r.value.shares).toEqual([{ memberId: "sofi", amount: 10000 }]);
    expect(r.ok && r.value.percentBp).toEqual({ sofi: 10000 });
  });
});

describe("computeShares — amount and members", () => {
  it.each([
    [0, "amount-not-positive"],
    [-500, "amount-not-positive"],
    [10.5, "amount-not-whole"],
    [MAX_AMOUNT + 1, "amount-too-large"],
  ])("rejects %s", (amount, code) => {
    const r = computeShares(amount, "sofi", { method: "equal", participants: ["sofi"] }, members);
    expect(!r.ok && r.error.code).toBe(code);
  });

  it("accepts the maximum amount exactly", () => {
    const r = computeShares(MAX_AMOUNT, "sofi", { method: "equal", participants: members }, members);
    expect(r.ok && r.value.shares.reduce((s, x) => s + x.amount, 0)).toBe(MAX_AMOUNT);
  });

  it("rejects people outside the group, as payer or participant", () => {
    expect(computeShares(100, "zoe", { method: "equal", participants: ["sofi"] }, members)).toEqual({
      ok: false,
      error: { code: "unknown-member", memberId: "zoe" },
    });
    expect(computeShares(100, "sofi", { method: "exact", amounts: { zoe: 100 } }, members).ok).toBe(false);
  });
});

describe("splitRows", () => {
  it("sends one row per share", () => {
    const r = computeShares(1000, "a", { method: "equal", participants: ["a", "b"] }, ["a", "b"]);
    expect(r.ok && splitRows(r.value)).toEqual([
      { member_id: "a", share_minor: 500 },
      { member_id: "b", share_minor: 500 },
    ]);
  });

  it("keeps everyone with a percentage, even when rounding leaves them at 0", () => {
    const r = computeShares(1, "a", { method: "percent", percents: { a: 5000, b: 5000 } }, ["a", "b"]);
    expect(r.ok && splitRows(r.value)).toEqual([
      { member_id: "a", share_minor: 1, percent_bp: 5000 },
      { member_id: "b", share_minor: 0, percent_bp: 5000 },
    ]);
  });
});
