/**
 * Property tests: thousands of random groups, each receiving a random sequence of actions by
 * random people — add / edit / delete expenses, record full or partial settlements, cancel
 * settlements, leave the group. Allowed or refused, after EVERY action the invariants must hold.
 * A fixed seed makes any failure reproducible.
 */
import { describe, expect, it } from "vitest";
import {
  addExpense,
  addMember,
  cancelSettlement,
  debts,
  deleteExpense,
  editExpense,
  emptyLedger,
  leaveGroup,
  nets,
  recordSettlement,
  settlementLimit,
  type ExpenseDraft,
  type Ledger,
} from "./ledger";
import type { SplitInput } from "./shares";

function rng(seed: number) {
  // mulberry32: small, fast, deterministic
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sum = (xs: Iterable<number>) => [...xs].reduce((a, b) => a + b, 0);

describe("ledger invariants under random actions", () => {
  it("hold for 800 groups × 60 actions", { timeout: 60_000 }, () => {
    const rand = rng(20261220);
    const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
    const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
    const counts = { allowed: 0, refused: 0 };

    for (let run = 0; run < 800; run++) {
      let g: Ledger = emptyLedger(["m0", "m1", "m2", "m3"].slice(0, int(2, 4)));
      let nextId = 0;
      const leftAtZero = new Set<string>();

      const randomSplit = (amount: number, people: string[]): SplitInput => {
        const parts = people.filter(() => rand() < 0.7);
        const who = parts.length ? parts : [pick(people)];
        const method = pick(["equal", "exact", "percent"] as const);
        if (method === "equal") return { method, participants: who };
        const total = method === "exact" ? amount : 10000;
        const cuts = who
          .slice(1)
          .map(() => int(0, total))
          .sort((a, b) => a - b);
        const values = [...cuts, total].map((c, i) => c - (i === 0 ? 0 : cuts[i - 1]));
        // Sometimes send a wrong total on purpose: must be refused.
        if (rand() < 0.1) values[0] += 1;
        const entries = Object.fromEntries(who.map((id, i) => [id, values[i]]));
        return method === "exact" ? { method, amounts: entries } : { method, percents: entries };
      };
      const draft = (id: string): ExpenseDraft => {
        const ids = g.members.map((m) => m.id);
        const amount = int(1, 5_000_000);
        return { id, paidBy: pick(ids), amount, split: randomSplit(amount, ids) };
      };

      for (let step = 0; step < 60; step++) {
        const before = g;
        const snapshot = structuredClone(g);
        const netsBefore = nets(g);
        const ids = g.members.map((m) => m.id);
        const actor = pick(ids);
        const op = pick(["add", "add", "edit", "delete", "settle", "settle", "cancel", "leave", "join"]);
        let result;

        if (op === "add") {
          result = addExpense(g, actor, draft(`e${nextId++}`));
        } else if (op === "edit" && g.expenses.length) {
          const target = pick(g.expenses);
          result = editExpense(g, actor, draft(target.id));
          if (actor !== target.createdBy) expect(result.ok).toBe(false);
        } else if (op === "delete" && g.expenses.length) {
          const target = pick(g.expenses);
          result = deleteExpense(g, actor, target.id);
          if (actor !== target.createdBy) expect(result.ok).toBe(false);
        } else if (op === "settle") {
          const options = debts(g);
          const d =
            options.length && rand() < 0.8
              ? pick(options)
              : { from: pick(ids), to: pick(ids), amount: int(1, 100000) };
          const limit = d.from === d.to ? 0 : settlementLimit(g, d.from, d.to);
          const amount = rand() < 0.15 ? limit + int(1, 1000) : Math.max(1, int(1, Math.max(1, limit)));
          result = recordSettlement(g, rand() < 0.5 ? d.from : d.to, {
            id: `s${nextId++}`,
            from: d.from,
            to: d.to,
            amount,
          });
          if (amount > limit) expect(result.ok).toBe(false);
        } else if (op === "cancel" && g.settlements.length) {
          const target = pick(g.settlements);
          result = cancelSettlement(g, rand() < 0.7 ? target.recordedBy : actor, target.id);
          if (result.ok) {
            const after = nets(result.value);
            expect(after.get(target.from)).toBe((netsBefore.get(target.from) ?? 0) - target.amount);
            expect(after.get(target.to)).toBe((netsBefore.get(target.to) ?? 0) + target.amount);
          }
        } else if (op === "leave") {
          result = leaveGroup(g, actor);
          if (result.ok) leftAtZero.add(actor);
        } else if (op === "join" && g.members.length < 6) {
          g = addMember(g, `m${g.members.length}`);
          continue;
        } else {
          continue;
        }

        // A refused action changes nothing; an allowed one never mutates the old ledger.
        expect(before).toEqual(snapshot);
        if (!result.ok) {
          counts.refused++;
          continue;
        }
        counts.allowed++;
        g = result.value;

        const n = nets(g);
        // 1. A group's balances always sum to exactly zero.
        expect(sum(n.values())).toBe(0);
        // 2. Expense edits/deletes never touch settlements.
        if (op === "edit" || op === "delete") expect(g.settlements).toBe(before.settlements);
        // 3. A settlement moves exactly its amount and flips nobody.
        if (op === "settle") {
          const s = g.settlements[g.settlements.length - 1];
          expect(n.get(s.from)).toBe((netsBefore.get(s.from) ?? 0) + s.amount);
          expect(n.get(s.to)).toBe((netsBefore.get(s.to) ?? 0) - s.amount);
          expect(n.get(s.from)!).toBeLessThanOrEqual(0);
          expect(n.get(s.to)!).toBeGreaterThanOrEqual(0);
        }
        // 4. Someone who left settled stays at zero forever (D21).
        for (const id of leftAtZero) expect(n.get(id)).toBe(0);
        // 5. Simplified debts reproduce every balance with at most n − 1 payments.
        const d = debts(g);
        expect(d.length).toBeLessThanOrEqual(Math.max(0, g.members.length - 1));
        for (const id of n.keys()) {
          expect(
            sum(d.filter((x) => x.to === id).map((x) => x.amount)) -
              sum(d.filter((x) => x.from === id).map((x) => x.amount)),
          ).toBe(n.get(id));
        }
        // 6. Every stored expense's shares add up to its amount.
        for (const e of g.expenses) expect(sum(e.shares.map((s) => s.amount))).toBe(e.amount);
      }
    }
    // Make sure the test really exercised both paths.
    expect(counts.allowed).toBeGreaterThan(12000);
    expect(counts.refused).toBeGreaterThan(2000);
  });
});
