/**
 * Every rule the money core can refuse, as a typed code (+ details for the message).
 * The same codes will come back from the database functions in Phase 2, so the UI shows one
 * consistent, friendly message whichever layer caught the problem. Text lives in messages.ts.
 */
export type MoneyError =
  // amounts
  | { code: "amount-not-positive" }
  | { code: "amount-too-large"; max: number }
  | { code: "amount-not-whole" }
  // splitting
  | { code: "no-participants" }
  | { code: "exact-mismatch"; remaining: number } // > 0 left to assign, < 0 over
  | { code: "percent-mismatch"; remainingBp: number }
  | { code: "negative-share" }
  // membership
  | { code: "unknown-member"; memberId: string }
  | { code: "member-left"; memberId: string }
  // permissions (D6, D17b, D19)
  | { code: "not-creator" }
  | { code: "not-recorder" }
  | { code: "not-involved" }
  // settlements (D17)
  | { code: "same-person" }
  | { code: "over-limit"; max: number }
  | { code: "already-cancelled" }
  // members (D21, leaving)
  | { code: "balance-not-zero"; net: number }
  // records
  | { code: "not-found" };

export type Result<T> = { ok: true; value: T } | { ok: false; error: MoneyError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(error: MoneyError): Result<T> => ({ ok: false, error });

/** Largest amount accepted: 999.999.999,99 (DATA_MODEL §3.6). */
export const MAX_AMOUNT = 99_999_999_999;

export function checkAmount(amount: number): MoneyError | null {
  if (!Number.isSafeInteger(amount)) return { code: "amount-not-whole" };
  if (amount <= 0) return { code: "amount-not-positive" };
  if (amount > MAX_AMOUNT) return { code: "amount-too-large", max: MAX_AMOUNT };
  return null;
}
