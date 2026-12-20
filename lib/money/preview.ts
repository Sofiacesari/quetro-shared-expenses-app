import type { Debt } from "./balances";
import { debts, nets, type Ledger } from "./ledger";

/**
 * What a change means for one person, before they save it (decision D16):
 * "After this change Mateo owes you $1.200", or a warning when a balance flips sign
 * (e.g. editing an expense after a partial settlement — DATA_MODEL §4.3b).
 */
export type MemberPreview = {
  netBefore: number;
  netAfter: number;
  /** The simplified debts that involve this person after the change. */
  debtsAfter: Debt[];
  /** True when the person goes from owing to being owed, or the reverse. */
  flips: boolean;
};

export function previewForMember(before: Ledger, after: Ledger, memberId: string): MemberPreview {
  const netBefore = nets(before).get(memberId) ?? 0;
  const netAfter = nets(after).get(memberId) ?? 0;
  return {
    netBefore,
    netAfter,
    debtsAfter: debts(after).filter((d) => d.from === memberId || d.to === memberId),
    flips: netBefore * netAfter < 0,
  };
}

/** Whether anyone in the group would flip sign (shown in the edit/delete confirmation). */
export function anyoneFlips(before: Ledger, after: Ledger): string[] {
  const a = nets(before);
  const b = nets(after);
  return [...a.keys()].filter((id) => (a.get(id) ?? 0) * (b.get(id) ?? 0) < 0);
}
