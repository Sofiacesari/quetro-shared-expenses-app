import { describe, expect, it } from "vitest";
import {
  maxSettlement,
  netBalances,
  simplifyDebts,
  type ExpenseInput,
  type SettlementInput,
} from "./balances";
import { splitEqual } from "./split";

const couple = ["sofi", "mateo"];
const groceries = (amount: number): ExpenseInput => ({
  paidBy: "sofi",
  amount,
  shares: splitEqual(amount, couple),
});

describe("the brief's couple example", () => {
  it("$2,000 split equally → Mateo owes $1,000; $600 then $400 brings it to zero", () => {
    const expenses = [groceries(200000)];
    const settlements: SettlementInput[] = [];
    expect(simplifyDebts(netBalances(couple, expenses, settlements))).toEqual([
      { from: "mateo", to: "sofi", amount: 100000 },
    ]);

    settlements.push({ from: "mateo", to: "sofi", amount: 60000 });
    expect(simplifyDebts(netBalances(couple, expenses, settlements))).toEqual([
      { from: "mateo", to: "sofi", amount: 40000 },
    ]);

    settlements.push({ from: "mateo", to: "sofi", amount: 40000 });
    expect(simplifyDebts(netBalances(couple, expenses, settlements))).toEqual([]);
    expect(expenses).toEqual([groceries(200000)]); // the expense is untouched
  });

  it("editing the expense after a partial settlement leaves the settlement alone (§4.3b)", () => {
    const settlements = [{ from: "mateo", to: "sofi", amount: 60000 }];
    const net = netBalances(couple, [groceries(100000)], settlements);
    expect(net.get("sofi")).toBe(-10000);
    expect(net.get("mateo")).toBe(10000);
    expect(settlements).toEqual([{ from: "mateo", to: "sofi", amount: 60000 }]);
  });

  it("cancelling a settlement puts the debt back up", () => {
    const net = netBalances(
      couple,
      [groceries(200000)],
      [{ from: "mateo", to: "sofi", amount: 60000, cancelled: true }],
    );
    expect(net.get("mateo")).toBe(-100000);
  });
});

describe("group of four (§4.2)", () => {
  it("matches the worked example", () => {
    const members = ["a", "b", "c", "d"];
    const net = netBalances(
      members,
      [
        { paidBy: "a", amount: 120000, shares: splitEqual(120000, ["b", "c", "d"]) },
        { paidBy: "b", amount: 30000, shares: splitEqual(30000, members) },
      ],
      [{ from: "d", to: "a", amount: 47500 }],
    );
    expect([...net.values()]).toEqual([65000, -17500, -47500, 0]);
    expect(simplifyDebts(net)).toEqual([
      { from: "c", to: "a", amount: 47500 },
      { from: "b", to: "a", amount: 17500 },
    ]);
    expect(maxSettlement(net, "b", "a")).toBe(17500);
    expect(maxSettlement(net, "a", "b")).toBe(0);
  });
});

describe("invariants (random)", () => {
  it("nets sum to zero and simplified debts reproduce every net", () => {
    const members = ["m0", "m1", "m2", "m3", "m4"];
    for (let run = 0; run < 2000; run++) {
      const expenses: ExpenseInput[] = Array.from({ length: 1 + Math.floor(Math.random() * 8) }, () => {
        const amount = 1 + Math.floor(Math.random() * 1_000_000);
        const parts = members.filter(() => Math.random() < 0.6);
        const who = parts.length ? parts : ["m0"];
        return { paidBy: members[Math.floor(Math.random() * 5)], amount, shares: splitEqual(amount, who) };
      });
      const net = netBalances(members, expenses, []);
      expect([...net.values()].reduce((a, b) => a + b, 0)).toBe(0);
      const debts = simplifyDebts(net);
      expect(debts.length).toBeLessThanOrEqual(members.length - 1);
      for (const m of members) {
        const received = debts.filter((d) => d.to === m).reduce((s, d) => s + d.amount, 0);
        const paid = debts.filter((d) => d.from === m).reduce((s, d) => s + d.amount, 0);
        expect(received - paid).toBe(net.get(m));
      }
    }
  });
});
