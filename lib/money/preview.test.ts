import { describe, expect, it } from "vitest";
import { addExpense, editExpense, emptyLedger, recordSettlement, type Ledger } from "./ledger";
import { anyoneFlips, previewForMember } from "./preview";
import { describeDebts, moneyErrorMessage, type MessageContext } from "./messages";
import { formatPercent } from "./format";
import type { MoneyError } from "./errors";

const must = (r: { ok: boolean; value?: Ledger }) => r.value as Ledger;
const NAMES: Record<string, string> = { sofi: "Sofi", mateo: "Mateo", lucia: "Lucía" };
const ctx: MessageContext = { currency: "ARS", name: (id) => NAMES[id] };
const groceries = (amount: number) => ({
  id: "g",
  paidBy: "sofi",
  amount,
  split: { method: "equal" as const, participants: ["sofi", "mateo"] },
});

describe("previewForMember (D16)", () => {
  it("shows the effect of adding an expense before saving", () => {
    const before = emptyLedger(["sofi", "mateo"]);
    const after = must(addExpense(before, "sofi", groceries(240000)));
    const p = previewForMember(before, after, "sofi");
    expect(p).toEqual({
      netBefore: 0,
      netAfter: 120000,
      debtsAfter: [{ from: "mateo", to: "sofi", amount: 120000 }],
      flips: false,
    });
    expect(describeDebts(p.debtsAfter, "sofi", ctx)).toBe("Mateo owes you $1.200");
    expect(describeDebts(p.debtsAfter, "mateo", ctx)).toBe("You owe Sofi $1.200");
  });

  it("flags a flip when an edit after a partial settlement reverses who owes whom", () => {
    let before = must(addExpense(emptyLedger(["sofi", "mateo"]), "sofi", groceries(200000)));
    before = must(recordSettlement(before, "mateo", { id: "s", from: "mateo", to: "sofi", amount: 60000 }));
    const after = must(editExpense(before, "sofi", groceries(100000)));
    expect(previewForMember(before, after, "sofi").flips).toBe(true);
    expect(anyoneFlips(before, after).sort()).toEqual(["mateo", "sofi"]);
    expect(describeDebts(previewForMember(before, after, "sofi").debtsAfter, "sofi", ctx)).toBe(
      "You owe Mateo $100",
    );
  });

  it("says all settled when nothing is owed", () => {
    expect(describeDebts([], "sofi", ctx)).toBe("All settled up");
  });
});

describe("moneyErrorMessage", () => {
  it.each<[MoneyError, string]>([
    [{ code: "exact-mismatch", remaining: 20000 }, "Amounts don't add up yet — $200 left to assign."],
    [{ code: "exact-mismatch", remaining: -150 }, "Amounts are $1,50 over the total."],
    [{ code: "percent-mismatch", remainingBp: 1 }, "Percentages don't add up yet — 0,01% left."],
    [{ code: "over-limit", max: 40000 }, "The most that can be paid back here is $400."],
    [{ code: "over-limit", max: 0 }, "There's nothing to settle between these two."],
    [{ code: "member-left", memberId: "lucia" }, "Lucía has left the group, so this can't be changed."],
    [{ code: "balance-not-zero", net: -40000 }, "Settle up first — you still owe $400."],
    [{ code: "not-creator" }, "Only the person who added this expense can change it."],
  ])("%j", (error, text) => {
    expect(moneyErrorMessage(error, ctx)).toBe(text);
  });
});

describe("formatPercent", () => {
  it("formats basis points in the user's number format", () => {
    expect(formatPercent(5000)).toBe("50%");
    expect(formatPercent(3333)).toBe("33,33%");
    expect(formatPercent(3333, "en-US")).toBe("33.33%");
  });
});
