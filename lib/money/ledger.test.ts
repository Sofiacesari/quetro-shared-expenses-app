import { describe, expect, it } from "vitest";
import {
  addExpense,
  cancelSettlement,
  debts,
  deleteExpense,
  editExpense,
  emptyLedger,
  leaveGroup,
  nets,
  recordSettlement,
  settlementLimit,
  type Ledger,
} from "./ledger";
import type { Result } from "./errors";

/** Unwraps a successful result, failing the test with the error otherwise. */
function must<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`Expected ok, got ${JSON.stringify(r.error)}`);
  return r.value;
}
const errorOf = <T>(r: Result<T>) => (r.ok ? null : r.error);

const groceries = (amount: number) => ({
  id: "groceries",
  paidBy: "sofi",
  amount,
  split: { method: "equal" as const, participants: ["sofi", "mateo"] },
});

function couple(): Ledger {
  return must(addExpense(emptyLedger(["sofi", "mateo"]), "sofi", groceries(200000)));
}

describe("the brief: $2,000 split equally, paid back in parts", () => {
  it("$1,000 owed → $600 partial → $400 → settled, expense unchanged", () => {
    let g = couple();
    expect(debts(g)).toEqual([{ from: "mateo", to: "sofi", amount: 100000 }]);

    g = must(recordSettlement(g, "sofi", { id: "s1", from: "mateo", to: "sofi", amount: 60000 }));
    expect(debts(g)).toEqual([{ from: "mateo", to: "sofi", amount: 40000 }]);
    expect(settlementLimit(g, "mateo", "sofi")).toBe(40000);

    g = must(recordSettlement(g, "mateo", { id: "s2", from: "mateo", to: "sofi", amount: 40000 }));
    expect(debts(g)).toEqual([]);
    expect(g.expenses).toEqual(couple().expenses);
    expect(g.settlements.map((s) => [s.amount, s.recordedBy])).toEqual([
      [60000, "sofi"],
      [40000, "mateo"],
    ]);
  });
});

describe("editing and deleting expenses (D6, D20)", () => {
  it("the creator's edit overwrites the expense and balances follow", () => {
    const g = must(editExpense(couple(), "sofi", groceries(300000)));
    expect(g.expenses).toHaveLength(1);
    expect(g.expenses[0].amount).toBe(300000);
    expect(debts(g)).toEqual([{ from: "mateo", to: "sofi", amount: 150000 }]);
  });

  it("nobody else can edit or delete it", () => {
    expect(errorOf(editExpense(couple(), "mateo", groceries(1)))).toEqual({ code: "not-creator" });
    expect(errorOf(deleteExpense(couple(), "mateo", "groceries"))).toEqual({ code: "not-creator" });
  });

  it("delete removes it completely and balances return to zero", () => {
    const g = must(deleteExpense(couple(), "sofi", "groceries"));
    expect(g.expenses).toEqual([]);
    expect(debts(g)).toEqual([]);
  });

  it("editing after a partial settlement keeps the settlement and may flip balances (§4.3b)", () => {
    let g = must(recordSettlement(couple(), "mateo", { id: "s1", from: "mateo", to: "sofi", amount: 60000 }));
    const settlementsBefore = g.settlements;
    g = must(editExpense(g, "sofi", groceries(100000)));
    expect(g.settlements).toBe(settlementsBefore);
    expect(nets(g).get("sofi")).toBe(-10000);
    expect(debts(g)).toEqual([{ from: "sofi", to: "mateo", amount: 10000 }]);
  });

  it("deleting after a settlement keeps the settlement too", () => {
    let g = must(
      recordSettlement(couple(), "mateo", { id: "s1", from: "mateo", to: "sofi", amount: 100000 }),
    );
    g = must(deleteExpense(g, "sofi", "groceries"));
    expect(g.settlements).toHaveLength(1);
    expect(debts(g)).toEqual([{ from: "sofi", to: "mateo", amount: 100000 }]);
  });

  it("edits can change payer, participants and method", () => {
    const g = must(
      editExpense(couple(), "sofi", {
        id: "groceries",
        paidBy: "mateo",
        amount: 200000,
        split: { method: "percent", percents: { sofi: 7500, mateo: 2500 } },
      }),
    );
    expect(debts(g)).toEqual([{ from: "sofi", to: "mateo", amount: 150000 }]);
    expect(g.expenses[0].createdBy).toBe("sofi"); // ownership never changes
  });

  it("missing expenses are reported, not silently ignored", () => {
    expect(errorOf(editExpense(couple(), "sofi", { ...groceries(1), id: "nope" }))).toEqual({
      code: "not-found",
    });
    expect(errorOf(deleteExpense(couple(), "sofi", "nope"))).toEqual({ code: "not-found" });
  });

  it("creating twice with the same id (double tap) adds it once", () => {
    const g = must(addExpense(couple(), "sofi", groceries(200000)));
    expect(g.expenses).toHaveLength(1);
  });
});

describe("settlement rules (D17, D17b, D19)", () => {
  it("blocks overpaying and paying when nothing is owed", () => {
    expect(
      errorOf(recordSettlement(couple(), "mateo", { id: "s", from: "mateo", to: "sofi", amount: 100001 })),
    ).toEqual({
      code: "over-limit",
      max: 100000,
    });
    expect(
      errorOf(recordSettlement(couple(), "sofi", { id: "s", from: "sofi", to: "mateo", amount: 1 })),
    ).toEqual({
      code: "over-limit",
      max: 0,
    });
  });

  it("only the two people involved may record it", () => {
    let g = must(
      addExpense(emptyLedger(["sofi", "mateo", "lucia"]), "sofi", {
        id: "e",
        paidBy: "sofi",
        amount: 3000,
        split: { method: "equal", participants: ["sofi", "mateo", "lucia"] },
      }),
    );
    expect(
      errorOf(recordSettlement(g, "lucia", { id: "s", from: "mateo", to: "sofi", amount: 1000 })),
    ).toEqual({
      code: "not-involved",
    });
    g = must(recordSettlement(g, "mateo", { id: "s", from: "mateo", to: "sofi", amount: 1000 }));
    expect(debts(g)).toEqual([{ from: "lucia", to: "sofi", amount: 1000 }]);
  });

  it("rejects paying yourself and non-positive amounts", () => {
    expect(
      errorOf(recordSettlement(couple(), "sofi", { id: "s", from: "sofi", to: "sofi", amount: 1 })),
    ).toEqual({
      code: "same-person",
    });
    expect(
      errorOf(recordSettlement(couple(), "mateo", { id: "s", from: "mateo", to: "sofi", amount: 0 }))?.code,
    ).toBe("amount-not-positive");
  });

  it("cancelling: recorder only, once, and the debt goes back up", () => {
    let g = must(recordSettlement(couple(), "sofi", { id: "s1", from: "mateo", to: "sofi", amount: 60000 }));
    expect(errorOf(cancelSettlement(g, "mateo", "s1"))).toEqual({ code: "not-recorder" });
    g = must(cancelSettlement(g, "sofi", "s1"));
    expect(g.settlements[0].cancelled).toBe(true); // still in history
    expect(debts(g)).toEqual([{ from: "mateo", to: "sofi", amount: 100000 }]);
    expect(errorOf(cancelSettlement(g, "sofi", "s1"))).toEqual({ code: "already-cancelled" });
  });

  it("in a group, people can repay someone other than the suggested person, without flipping", () => {
    // Lucía owes Sofi 100, Sofi owes Mateo 100 → simplified: Lucía pays Mateo.
    let g = emptyLedger(["sofi", "mateo", "lucia"]);
    g = must(
      addExpense(g, "sofi", {
        id: "a",
        paidBy: "sofi",
        amount: 100,
        split: { method: "exact", amounts: { lucia: 100 } },
      }),
    );
    g = must(
      addExpense(g, "mateo", {
        id: "b",
        paidBy: "mateo",
        amount: 100,
        split: { method: "exact", amounts: { sofi: 100 } },
      }),
    );
    expect(debts(g)).toEqual([{ from: "lucia", to: "mateo", amount: 100 }]);
    // Sofi is at 0 overall, so Lucía paying Sofi directly is not allowed (it would flip Sofi).
    expect(
      errorOf(recordSettlement(g, "lucia", { id: "s", from: "lucia", to: "sofi", amount: 100 })),
    ).toEqual({
      code: "over-limit",
      max: 0,
    });
    g = must(recordSettlement(g, "lucia", { id: "s", from: "lucia", to: "mateo", amount: 100 }));
    expect(debts(g)).toEqual([]);
  });
});

describe("members who left (D21) and leaving", () => {
  function tripWithTomiSettledAndGone(): Ledger {
    let g = emptyLedger(["sofi", "mateo", "tomi"]);
    g = must(
      addExpense(g, "sofi", {
        id: "e",
        paidBy: "sofi",
        amount: 3000,
        split: { method: "equal", participants: ["sofi", "mateo", "tomi"] },
      }),
    );
    g = must(recordSettlement(g, "tomi", { id: "s", from: "tomi", to: "sofi", amount: 1000 }));
    return must(leaveGroup(g, "tomi"));
  }

  it("can only leave with a zero balance", () => {
    expect(errorOf(leaveGroup(couple(), "mateo"))).toEqual({ code: "balance-not-zero", net: -100000 });
    expect(tripWithTomiSettledAndGone().members.find((m) => m.id === "tomi")?.active).toBe(false);
  });

  it("locks expenses and settlements that involve them", () => {
    const g = tripWithTomiSettledAndGone();
    expect(errorOf(deleteExpense(g, "sofi", "e"))).toEqual({ code: "member-left", memberId: "tomi" });
    expect(
      errorOf(
        editExpense(g, "sofi", {
          id: "e",
          paidBy: "sofi",
          amount: 1,
          split: { method: "equal", participants: ["sofi"] },
        }),
      ),
    ).toEqual({
      code: "member-left",
      memberId: "tomi",
    });
    expect(errorOf(cancelSettlement(g, "tomi", "s"))?.code).toBe("member-left");
  });

  it("can't be added to new expenses or settlements", () => {
    const g = tripWithTomiSettledAndGone();
    expect(
      errorOf(
        addExpense(g, "sofi", {
          id: "n",
          paidBy: "sofi",
          amount: 100,
          split: { method: "equal", participants: ["tomi", "sofi"] },
        }),
      ),
    ).toEqual({
      code: "member-left",
      memberId: "tomi",
    });
    expect(
      errorOf(
        addExpense(g, "tomi", {
          id: "n",
          paidBy: "sofi",
          amount: 100,
          split: { method: "equal", participants: ["sofi"] },
        }),
      )?.code,
    ).toBe("member-left");
  });

  it("balances of the remaining members are untouched by someone leaving", () => {
    const g = tripWithTomiSettledAndGone();
    expect(debts(g)).toEqual([{ from: "mateo", to: "sofi", amount: 1000 }]);
  });
});
