/**
 * Demo data for the Phase 0 preview screens ONLY. Fictional; replaced by real data in Phase 2+.
 * Balances below are computed with the real money functions, so the preview is self-consistent.
 */
import type { CategoryKey } from "./categories";
import type { CurrencyCode } from "./money/currencies";
import { simplifyDebts, type Debt } from "./money/balances";
import { addExpense, emptyLedger, nets, recordSettlement, type Ledger } from "./money/ledger";
import { orderParticipants, splitEqual } from "./money/split";

export const ME = "sofi";
export const PEOPLE: Record<string, string> = { sofi: "Sofi", mateo: "Mateo", lucia: "Lucía", tomi: "Tomi" };

type DemoExpense = {
  id: string;
  description: string;
  category: CategoryKey;
  amount: number;
  paidBy: string;
  participants: string[];
  date: string;
  order: number; // newest = highest
};
type DemoSettlement = {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  note?: string;
  recordedBy: string;
  order: number;
};
export type DemoGroup = {
  id: string;
  name: string;
  currency: CurrencyCode;
  members: string[];
  expenses: DemoExpense[];
  settlements: DemoSettlement[];
};

export const GROUPS: DemoGroup[] = [
  {
    id: "couple",
    name: "Mateo & Sofi",
    currency: "ARS",
    members: ["sofi", "mateo"],
    expenses: [
      {
        id: "e1",
        description: "Supermarket",
        category: "groceries",
        amount: 4860000,
        paidBy: "sofi",
        participants: ["sofi", "mateo"],
        date: "Dec 18",
        order: 6,
      },
      {
        id: "e2",
        description: "Sushi night",
        category: "food",
        amount: 3100000,
        paidBy: "mateo",
        participants: ["sofi", "mateo"],
        date: "Dec 14",
        order: 3,
      },
      {
        id: "e3",
        description: "Electricity bill",
        category: "home",
        amount: 2275050,
        paidBy: "sofi",
        participants: ["sofi", "mateo"],
        date: "Dec 10",
        order: 1,
      },
    ],
    settlements: [
      {
        id: "s1",
        from: "mateo",
        to: "sofi",
        amount: 500000,
        date: "Dec 19",
        note: "Bank transfer",
        recordedBy: "sofi",
        order: 7,
      },
    ],
  },
  {
    id: "trip",
    name: "Bariloche weekend",
    currency: "ARS",
    members: ["sofi", "mateo", "lucia", "tomi"],
    expenses: [
      {
        id: "e4",
        description: "Cabin",
        category: "travel",
        amount: 24000000,
        paidBy: "lucia",
        participants: ["sofi", "mateo", "lucia", "tomi"],
        date: "Dec 16",
        order: 5,
      },
      {
        id: "e5",
        description: "Bus tickets",
        category: "transport",
        amount: 9600000,
        paidBy: "sofi",
        participants: ["sofi", "mateo", "lucia", "tomi"],
        date: "Dec 15",
        order: 4,
      },
      {
        id: "e6",
        description: "Ski rental",
        category: "entertainment",
        amount: 3200000,
        paidBy: "tomi",
        participants: ["sofi", "tomi"],
        date: "Dec 12",
        order: 2,
      },
    ],
    settlements: [],
  },
];

/** The group as a real ledger, built with the same rules the app will enforce. */
export function groupLedger(g: DemoGroup): Ledger {
  let ledger = emptyLedger(g.members);
  for (const e of [...g.expenses].sort((a, b) => a.order - b.order)) {
    const r = addExpense(ledger, e.paidBy, {
      id: e.id,
      paidBy: e.paidBy,
      amount: e.amount,
      split: { method: "equal", participants: e.participants },
    });
    if (!r.ok) throw new Error(`Demo expense ${e.id} is invalid: ${r.error.code}`);
    ledger = r.value;
  }
  for (const s of g.settlements) {
    const r = recordSettlement(ledger, s.recordedBy, { id: s.id, from: s.from, to: s.to, amount: s.amount });
    if (!r.ok) throw new Error(`Demo settlement ${s.id} is invalid: ${r.error.code}`);
    ledger = r.value;
  }
  return ledger;
}

function sharesOf(e: DemoExpense) {
  return splitEqual(e.amount, orderParticipants(e.paidBy, e.participants));
}

export function groupNet(g: DemoGroup) {
  return nets(groupLedger(g));
}

export type MyDebt = Debt & { group: string; currency: CurrencyCode };

/** Outstanding debts that involve me, across groups. */
export function myDebts(): MyDebt[] {
  return GROUPS.flatMap((g) =>
    simplifyDebts(groupNet(g))
      .filter((d) => d.from === ME || d.to === ME)
      .map((d) => ({ ...d, group: g.name, currency: g.currency })),
  );
}

/** Totals for the balance card (all demo groups are ARS, so one currency). */
export function myTotals() {
  let owe = 0;
  let owed = 0;
  for (const g of GROUPS) {
    const n = groupNet(g).get(ME) ?? 0;
    if (n < 0) owe += -n;
    else owed += n;
  }
  return { owe, owed, currency: "ARS" as CurrencyCode };
}

/** How an expense affects me: > 0 I lent, < 0 I owe. */
function myImpact(e: DemoExpense): number {
  const mine = sharesOf(e).find((s) => s.memberId === ME)?.amount ?? 0;
  return (e.paidBy === ME ? e.amount : 0) - mine;
}

export type ActivityItem =
  | {
      kind: "expense";
      id: string;
      description: string;
      category: CategoryKey;
      group: string;
      amount: number;
      currency: CurrencyCode;
      date: string;
      impact: number;
      order: number;
    }
  | {
      kind: "settlement";
      id: string;
      from: string;
      to: string;
      amount: number;
      currency: CurrencyCode;
      date: string;
      note?: string;
      recordedBy: string;
      order: number;
    };

export function recentActivity(limit = 6): ActivityItem[] {
  const items: ActivityItem[] = GROUPS.flatMap((g) => [
    ...g.expenses.map((e): ActivityItem => ({
      kind: "expense",
      id: e.id,
      description: e.description,
      category: e.category,
      group: g.name,
      amount: e.amount,
      currency: g.currency,
      date: e.date,
      impact: myImpact(e),
      order: e.order,
    })),
    ...g.settlements.map((s): ActivityItem => ({
      kind: "settlement",
      id: s.id,
      from: PEOPLE[s.from],
      to: s.to === ME ? "you" : PEOPLE[s.to],
      amount: s.amount,
      currency: g.currency,
      date: s.date,
      note: s.note,
      recordedBy: PEOPLE[s.recordedBy],
      order: s.order,
    })),
  ]);
  return items.sort((a, b) => b.order - a.order).slice(0, limit);
}
