/**
 * Randomized cross-check: the database must behave exactly like lib/money/ledger.ts.
 *
 * Plays a long random sequence of actions (add/edit/delete expenses, full/partial/over-limit
 * settlements, cancellations, people leaving) by random members of one group. Each action runs
 * through the TypeScript reference first, which says whether it should succeed or which error it
 * should give. We then write SQL that performs the same action as that member through the real
 * database functions and checks: same outcome, same error code, and identical balances afterwards.
 *
 * Usage: npx tsx supabase/tests/crosscheck.ts [seed] [actions] > crosscheck.sql
 * (scripts/db-test.sh does this for you.)
 */
import {
  addExpense,
  cancelSettlement,
  deleteExpense,
  editExpense,
  emptyLedger,
  leaveGroup,
  nets,
  recordSettlement,
  settlementLimit,
  type Ledger,
} from "../../lib/money/ledger";
import { computeShares, splitRows, type SplitInput } from "../../lib/money/shares";

const seed = Number(process.argv[2] ?? 20261220);
const steps = Number(process.argv[3] ?? 400);

// Small deterministic PRNG (mulberry32), so a failing seed can be replayed exactly.
let state = seed >>> 0;
function rand(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const chance = (p: number) => rand() < p;

const MEMBERS = ["m1", "m2", "m3", "m4"];
const userOf = (m: string) => `c0000000-0000-4000-8000-00000000000${m.slice(1)}`;
const uuid = (prefix: string, n: number) =>
  `${prefix}000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
const sqlMember = (m: string) => `qt.mid(${m.slice(1)})`;
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

let ledger: Ledger = emptyLedger(MEMBERS);
const out: string[] = [];
let expenseCount = 0;
let settlementCount = 0;

function randomAmount(): number {
  return pick([int(1, 9), int(10, 999), int(1000, 250000), int(1, 3) * 100000]);
}

function randomSplit(amount: number): SplitInput {
  const people = MEMBERS.filter(() => chance(0.7));
  if (people.length === 0) people.push(pick(MEMBERS));
  const method = pick(["equal", "equal", "exact", "percent"] as const);
  if (method === "equal") return { method, participants: people };
  if (method === "exact") {
    // random cut points that add up to the amount
    const amounts: Record<string, number> = {};
    let left = amount;
    people.forEach((p, i) => {
      const v = i === people.length - 1 ? left : int(0, left);
      amounts[p] = v;
      left -= v;
    });
    return { method, amounts };
  }
  const percents: Record<string, number> = {};
  let left = 10000;
  people.forEach((p, i) => {
    const v = i === people.length - 1 ? left : int(0, left);
    percents[p] = v;
    left -= v;
  });
  return { method, percents };
}

/** SQL for the split rows the app would send (computed in TypeScript, as the real app does). */
function splitsSql(amount: number, paidBy: string, split: SplitInput): string | null {
  const computed = computeShares(
    amount,
    paidBy,
    split,
    ledger.members.map((m) => m.id),
  );
  if (!computed.ok) return null;
  const rows = splitRows(computed.value).map(
    (r) =>
      `qt.split(${sqlMember(r.member_id)}, ${r.share_minor}${r.percent_bp !== undefined ? `, ${r.percent_bp}` : ""})`,
  );
  return `jsonb_build_array(${rows.join(", ")})`;
}

function emit(label: string, actor: string, call: string, expected: string) {
  out.push(`  perform qt.login(${q(userOf(actor))});`);
  out.push(`  perform qt.expect(${q(label)}, ${q(call)}, ${q(expected)});`);
}

function step(i: number) {
  const active = ledger.members.filter((m) => m.active).map((m) => m.id);
  const actor = pick(active);
  const roll = rand();

  if (roll < 0.35 || ledger.expenses.length === 0) {
    const id = uuid("e1", ++expenseCount);
    const amount = randomAmount();
    const paidBy = chance(0.8) ? pick(active) : pick(MEMBERS);
    const split = randomSplit(amount);
    const splits = splitsSql(amount, paidBy, split);
    if (!splits) return; // the form would not let you submit this
    const result = addExpense(ledger, actor, { id, paidBy, amount, split });
    emit(
      `#${i} add expense by ${actor}`,
      actor,
      `select public.create_expense('${id}', qt.gid(), 'Expense ${i}', ${amount}, null, 'other', qt.mid(${paidBy.slice(1)}), '${split.method}', ${splits})`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  } else if (roll < 0.5) {
    const target = pick(ledger.expenses);
    const editor = chance(0.6) ? target.createdBy : actor;
    if (!active.includes(editor)) return;
    const amount = chance(0.5) ? target.amount : randomAmount();
    const paidBy = chance(0.8) ? pick(active) : pick(MEMBERS);
    const split = randomSplit(amount);
    const splits = splitsSql(amount, paidBy, split);
    if (!splits) return;
    const result = editExpense(ledger, editor, { id: target.id, paidBy, amount, split });
    emit(
      `#${i} edit expense by ${editor}`,
      editor,
      `select public.update_expense('${target.id}', (select updated_at from public.expenses where id = '${target.id}'), 'Edited ${i}', ${amount}, null, 'other', qt.mid(${paidBy.slice(1)}), '${split.method}', ${splits})`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  } else if (roll < 0.58) {
    const target = pick(ledger.expenses);
    const who = chance(0.6) && active.includes(target.createdBy) ? target.createdBy : actor;
    const result = deleteExpense(ledger, who, target.id);
    emit(
      `#${i} delete expense by ${who}`,
      who,
      `select public.delete_expense('${target.id}')`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  } else if (roll < 0.85) {
    // settle: usually a real debt, sometimes too much or between the wrong people
    const from = chance(0.85) ? actor : pick(MEMBERS);
    const to = pick(MEMBERS);
    const limit = settlementLimit(ledger, from, to);
    const amount = pick([limit, Math.max(1, Math.floor(limit / 2)), limit + 1, int(1, 5000)]);
    const recorder = chance(0.8) ? actor : pick(active);
    const id = uuid("51", ++settlementCount);
    const result = recordSettlement(ledger, recorder, { id, from, to, amount });
    emit(
      `#${i} settle ${from}→${to} ${amount} by ${recorder}`,
      recorder,
      `select public.record_settlement('${id}', qt.gid(), ${sqlMember(from)}, ${sqlMember(to)}, ${amount})`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  } else if (roll < 0.95) {
    if (ledger.settlements.length === 0) return;
    const target = pick(ledger.settlements);
    const who = chance(0.6) && active.includes(target.recordedBy) ? target.recordedBy : actor;
    const result = cancelSettlement(ledger, who, target.id);
    emit(
      `#${i} cancel settlement by ${who}`,
      who,
      `select public.cancel_settlement('${target.id}')`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  } else {
    if (active.length <= 2) return;
    const result = leaveGroup(ledger, actor);
    emit(
      `#${i} ${actor} leaves`,
      actor,
      `select public.leave_group(qt.gid())`,
      result.ok ? "ok" : result.error.code,
    );
    if (result.ok) ledger = result.value;
  }

  // after every step, the database's balances must equal the reference's
  const expected = Object.fromEntries([...nets(ledger)].map(([m, n]) => [m.slice(1), n]));
  out.push(`  perform qt.admin();`);
  out.push(
    `  perform qt.eq(${q(`#${i} balances`)}, (select jsonb_object_agg(k, (select net_minor from private.group_nets(qt.gid()) n where n.member_id = mm.id)) from qt.m mm), ${q(JSON.stringify(expected))}::jsonb);`,
  );
}

for (let i = 1; i <= steps; i++) step(i);

const users = MEMBERS.map(
  (m) =>
    `  ('${userOf(m)}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '${m}@example.test', '{"display_name":"${m}"}')`,
).join(",\n");

console.log(`-- Generated by supabase/tests/crosscheck.ts (seed ${seed}, ${steps} actions). Do not edit.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
${users};

create table qt.m (k int primary key, id uuid not null);
create table qt.g (id uuid not null);
grant select on qt.m, qt.g to authenticated;
create function qt.mid(p_k int) returns uuid language sql stable as $$ select id from qt.m where k = p_k $$;
create function qt.gid() returns uuid language sql stable as $$ select id from qt.g $$;
grant execute on function qt.mid(int), qt.gid() to authenticated;

do $setup$
declare g uuid; tok text;
begin
  perform qt.login('${userOf("m1")}');
  g := (public.create_group('Crosscheck', 'friends', 'ARS')).id;
  tok := (select token from public.get_or_reset_invite(g));
  ${MEMBERS.slice(1)
    .map((m) => `perform qt.login('${userOf(m)}'); perform public.accept_invite(tok);`)
    .join("\n  ")}
  perform qt.admin();
  insert into qt.g values (g);
  insert into qt.m select substr(display_name, 2)::int, id from public.group_members where group_id = g;
end;
$setup$;

do $run$
begin
${out.join("\n")}
end;
$run$;`);
