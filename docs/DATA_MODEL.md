# Quetro — Data Model, Money Logic & Security

Database: **Supabase Postgres**. Auth: **Supabase Auth**. All schema changes are SQL migration files
committed to the repo (`supabase/migrations/*.sql`), never clicked together in the dashboard.

---

## 1. Core ideas (read this first)

1. **Money is stored as whole numbers of the smallest unit** ("minor units": cents, centavos).
   `$1,260.50` is stored as `126050`. No floating-point numbers ever touch money, so there are no
   `0.1 + 0.2 = 0.30000000000000004` errors. Column type: `bigint`.
2. **Every split is stored as an exact amount.** Whether the user picked Equal, Custom or Percent, the
   result saved in the database is "Mateo's share = 42000". Balances only ever add up those numbers.
3. **Balances are calculated, never stored.** There's no `balance` column that could drift out of sync.
   Balances are a SQL view computed from expenses + splits + settlements every time they're read. With
   the expected data size (thousands of rows, not millions) this is instant.
4. **The database guards the rules, not just the app.** Constraints and checks in Postgres guarantee
   that splits always add up to the expense total, so even a bug in the UI can't corrupt balances.
5. **People in a group are `group_members`, not users.** Expenses point to members. This allows
   placeholder members (no account yet), keeps history when someone leaves, and survives account deletion.
6. **Expenses are overwritten, not versioned.** Editing an expense updates its row and replaces its split
   rows in one transaction; deleting removes the expense and its splits for good. No history or old
   versions are stored. Only the expense's creator can do either, enforced by the database.
7. **Settlements are separate and independent.** A repayment is its own `settlements` row with no link to
   any expense, so editing or deleting an expense can never change a settlement. Settlements are never
   edited; a mistaken one is *cancelled* (`cancelled_at`) and stays visible, struck through.
8. **Balances follow automatically.** Because balances are always computed from the current expenses,
   splits and settlements (§4), any add, edit or delete is reflected immediately with no extra code.

---

## 2. Entity-relationship overview

```
auth.users (Supabase)
    │ 1:1
    ▼
profiles ──────────────┐
    │ 0..1             │ created_by
    ▼                  ▼
group_members  ◀──N:1── groups ──1:N──▶ group_invites
  ▲  ▲  ▲               │  │
  │  │  │               │  └──1:N──▶ activity_events
  │  │  └─ paid_by ── expenses ──1:N──▶ expense_splits ──N:1──▶ group_members
  │  │                  │
  │  └── from_member ─ settlements
  └───── to_member ──┘
currencies ◀── groups.currency
```

---

## 3. Tables

Conventions: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()`,
snake_case, all money columns end in `_minor` and are `bigint`.

### 3.1 `currencies` (reference data)
| Column | Type | Notes |
|---|---|---|
| `code` | `char(3)` PK | ISO 4217: `ARS`, `USD`, `EUR`, `BRL`, `CLP`, `UYU`, `MXN`, `GBP`, … |
| `minor_units` | `smallint` | 2 for most, 0 for CLP/JPY. Drives formatting and parsing. |
| `name` | `text` | "Argentine peso" |

### 3.2 `profiles`
One row per user, created automatically by a trigger when someone signs up.
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK, FK → `auth.users.id` on delete cascade | |
| `display_name` | `text` not null, 1–40 chars | |
| `avatar_url` | `text` null | |
| `locale` | `text` not null default `'es-AR'` (decision D1) | Number/date formatting |
| `default_currency` | `char(3)` FK → currencies | For new groups |
| `created_at`, `updated_at` | `timestamptz` | |

### 3.3 `groups`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `name` | `text` not null, 1–50 chars | |
| `type` | `text` check in (`couple`,`friends`,`trip`,`apartment`,`holidays`,`other`) | |
| `currency` | `char(3)` FK → currencies | Locked once the group has any expense/settlement |
| `cover` | `text` null | Key of a curated cover (icon + colour); photo URL later |
| `created_by` | `uuid` FK → profiles | |
| `created_at`, `updated_at` | `timestamptz` | |

### 3.4 `group_members`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Referenced by expenses/splits/settlements |
| `group_id` | `uuid` FK → groups on delete cascade | |
| `user_id` | `uuid` FK → profiles, **null** for placeholders / deleted accounts | |
| `placeholder` | `boolean` default false | True for "Tomi" added by name before he has an account. Only placeholders can be claimed (a deleted account also has `user_id` null, but isn't claimable). |
| `display_name` | `text` not null | Copied from profile at join (kept for placeholders & "Former member") |
| `role` | `text` check in (`owner`,`member`) | |
| `joined_at` | `timestamptz` | |
| `left_at` | `timestamptz` null | Set when leaving/removed; row is kept |

Constraints: `unique (group_id, user_id)` where `user_id is not null` (one membership per user per group);
exactly one `owner` per group (partial unique index on `(group_id) where role = 'owner'`).
A member is **active** when `left_at is null`.

### 3.5 `group_invites`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `group_id` | `uuid` FK → groups | |
| `token` | `text` unique | 32 random bytes, base64url. The table has **no access policy**, so tokens are only reachable through the invite functions. (Stored as-is, not hashed, so any member can re-open the share sheet and get the same link; anyone able to read the raw table could already read every group.) |
| `created_by_member_id` | `uuid` FK → group_members | |
| `expires_at` | `timestamptz` not null | default now() + 7 days |
| `revoked_at` | `timestamptz` null | Set when the link is reset |

One active invite per group (partial unique index on `group_id where revoked_at is null`). A placeholder
claim is offered on the join screen rather than baked into the link, so the same link works for everyone.

### 3.6 `expenses`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | **Generated by the client** before submit → makes create idempotent (double-tap safe) |
| `group_id` | `uuid` FK → groups | Can't be changed by an edit |
| `description` | `text` not null, 1–80 chars | |
| `amount_minor` | `bigint` not null, check `> 0 and <= 99999999999` | |
| `currency` | `char(3)` not null | Copy of group currency at creation (defensive, enables multi-currency later) |
| `category` | `text` check in (`food`,`groceries`,`transport`,`travel`,`home`,`entertainment`,`shopping`,`health`,`other`) | Text + check is easier to extend than a Postgres enum |
| `expense_date` | `date` not null | Calendar date, no timezone surprises |
| `paid_by_member_id` | `uuid` not null FK → group_members | Must belong to the same group |
| `split_method` | `text` check in (`equal`,`exact`,`percent`) | |
| `notes` | `text` null, ≤ 500 chars | |
| `created_by_member_id` | `uuid` not null FK → group_members | **Ownership**: only this member may edit or delete the expense. Shown as "Added by…" (not an edit record). Never changes. |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | Internal only — used to refuse a save from a stale screen (§6). Never displayed. |

There is **no** version table, audit table, `edited_by` column or soft-delete column. An edit overwrites
the row; a delete removes it (its `expense_splits` go with it via `on delete cascade`).
A `before update` trigger refuses changes to `id`, `group_id`, `created_by_member_id` and `created_at`.

### 3.7 `expense_splits`
| Column | Type | Notes |
|---|---|---|
| `expense_id` | `uuid` FK → expenses on delete cascade | |
| `group_id` | `uuid` | Copy of the expense's group, so foreign keys can prove the member is in the same group and RLS can filter directly |
| `member_id` | `uuid` FK → group_members | Must belong to the expense's group |
| `share_minor` | `bigint` not null, check `>= 0` | **The exact amount this person consumed**. 0 only in percent splits, when rounding a tiny amount leaves someone at 0 (their % is kept) |
| `percent_bp` | `int` null, check `0..10000` | Basis points (1% = 100) — only for `percent` method, kept so the details screen can show "30%" as entered |
| PK | `(expense_id, member_id)` | A person appears at most once |

**Invariant (enforced by a deferred constraint trigger at commit):**
`sum(share_minor) = expenses.amount_minor` for every expense, and for `percent` expenses
`sum(percent_bp) = 10000`.

### 3.8 `settlements` (core)
A settlement is a **separate record** of one person paying another back. It has **no foreign key to any
expense**, so expense edits and deletes can't touch it. It's never edited.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK (client-generated → idempotent, double-tap safe) | |
| `group_id` | `uuid` FK → groups | |
| `from_member_id` | `uuid` FK → group_members | **Who paid** (the person who owed) |
| `to_member_id` | `uuid` FK → group_members | **Who received** the money |
| `amount_minor` | `bigint` check `> 0` | Full or partial |
| `currency` | `char(3)` | Copy of the group currency |
| `settled_on` | `date` not null | When the money actually changed hands |
| `note` | `text` null, ≤ 200 chars | "Bank transfer" |
| `created_by_member_id` | `uuid` FK → group_members | Who recorded it (either side may) |
| `created_at` | `timestamptz` | |
| `cancelled_at` | `timestamptz` null | Set once by the recorder if it was a mistake; never cleared |
| `cancelled_by_member_id` | `uuid` null | |

**Immutability trigger:** `before update` on `settlements` rejects every change except setting
`cancelled_at`/`cancelled_by_member_id` from null; `before delete` rejects deletes (except the cascade when
an owner deletes a fully-settled group).

Checks: `from_member_id <> to_member_id`; both members in the same group as the settlement.
The no-overpayment rule is checked in `record_settlement` (§6) against current balances, not as a
table constraint, because balances change over time.

### 3.9 `activity_events` (append-only, membership & group events only)
| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` identity PK | Ordered |
| `group_id` | `uuid` FK → groups | |
| `actor_member_id` | `uuid` FK → group_members | |
| `kind` | `text` | `member_joined`, `member_left`, `member_removed`, `member_claimed`, `group_updated` |
| `entity_id` | `uuid` null | Member id |
| `payload` | `jsonb` | Snapshot for display, e.g. `{"name":"Lucia"}` |
| `created_at` | `timestamptz` | |

Written inside the same transaction as the change it describes. No one can update or delete rows here.

**Why expenses and settlements aren't in this table:** the Activity feed reads expenses and settlements
**directly from their own tables** (a `group_feed` view that unions them with these events, ordered by date).
So an edited expense automatically shows its new values, a deleted one simply disappears, and no stale
copy of old values is kept anywhere — matching the "no edit history" requirement.

Foreign keys to `group_members` are `deferrable initially deferred` (checked at commit), so deleting a
whole group removes members, expenses and settlements in one go. Members are never deleted on their own.

### 3.10 Indexes
- `group_members (user_id) where left_at is null` — "my groups".
- `expenses (group_id, expense_date desc, id)` — group lists and the feed.
- `expenses (created_by_member_id)`.
- `expense_splits (member_id)` — balances, stats.
- `settlements (group_id, settled_on desc)`.
- `activity_events (group_id, id desc)` — feeds.

---

## 4. Balances

### 4.1 Formula
For a member *m* in a group (all current expenses; settlements where `cancelled_at is null`):

```
paid(m)     = Σ expenses.amount_minor where paid_by = m
            + Σ settlements.amount_minor where from = m
consumed(m) = Σ expense_splits.share_minor where member = m
            + Σ settlements.amount_minor where to = m

net(m) = paid(m) − consumed(m)

net > 0  → m is owed money
net < 0  → m owes money
net = 0  → settled up
```

Because every expense's splits add up to its amount, and every settlement adds +X to one person and
−X to another, **Σ net(m) over a group is always exactly 0**. We test this invariant constantly.

### 4.2 Worked example (group of 4, amounts in dollars for readability)
| Event | A | B | C | D |
|---|---|---|---|---|
| Hotel $1,200 paid by **A**, shared equally by **B, C, D** ($400 each) | +1,200 | −400 | −400 | −400 |
| Dinner $300 paid by **B**, shared equally by all 4 ($75 each) | −75 | +300 −75 | −75 | −75 |
| **Net after expenses** | **+1,125** | **−175** | **−475** | **−475** |
| Settlement: **D** pays **A** $475 | −475 | | | +475 |
| **Net now** | **+650** | **−175** | **−475** | **0** |

Check: 650 − 175 − 475 + 0 = 0 ✓ — the hotel and dinner rows are untouched; only a settlement was added.

### 4.2b The couple example from the brief
| Event | Sofi | Mateo | Outstanding |
|---|---|---|---|
| Groceries $2,000 paid by Sofi, equal split ($1,000 each) | +2,000 −1,000 = **+1,000** | **−1,000** | Mateo owes Sofi $1,000 |
| Settlement Mateo → Sofi $600 (partial) | −600 → **+400** | +600 → **−400** | Mateo owes Sofi $400 |
| Settlement Mateo → Sofi $400 | **0** | **0** | All settled up ✓ |

History afterwards: 1 expense (unchanged) + 2 settlements.

### 4.3 Where it's computed
- SQL view `group_member_balances (group_id, member_id, paid_minor, consumed_minor, net_minor)` created
  with `security_invoker = true`, so it automatically respects Row Level Security.
- Home dashboard: view `my_group_balances` = my row from the view above, per group, with group currency.
  "You owe" = sum of my negative nets; "You are owed" = sum of my positive nets — **per currency**.
- Because it's computed on read, adding, **editing or deleting** an expense — or recording/cancelling a
  settlement — updates balances, outstanding debts, the dashboard and stats automatically.

### 4.3b Example: editing after a partial settlement
| Event | Sofi | Mateo |
|---|---|---|
| Groceries $2,000 paid by Sofi, equal split | +1,000 | −1,000 |
| Settlement Mateo → Sofi $600 | +400 | −400 |
| **Sofi edits** the expense to $1,000 (splits become $500 / $500) | +500 − 600 = **−100** | **+100** |

The $600 settlement is untouched. The recalculation shows Sofi now owes Mateo $100 (he overpaid), and the
edit confirmation screen showed that before Sofi saved.

### 4.4 Outstanding debts (debt simplification)
Computed in TypeScript (pure function, unit-tested) from the list of net balances:

```
creditors = members with net > 0, sorted by net desc (tie → member id)
debtors   = members with net < 0, sorted by |net| desc (tie → member id)
while both lists non-empty:
    x = min(creditor.net, |debtor.net|)
    emit "debtor pays creditor x"
    subtract x from both; drop whoever reaches 0
```
This produces at most *(n − 1)* transfers and is deterministic (same input → same suggestions).
Example: nets A +650, B −175, C −475 → "C owes A $475", "B owes A $175".
For a couple it's always a single line: "Mateo owes you $X".

These pairs are what the UI shows as **outstanding debts** (Home and group Balances), each with a
Mark as paid / Settle up button that pre-fills a settlement with that pair and amount.

### 4.5 Settlement limits (no overpaying — decision D17)
When recording "*from* pays *to* X":
```
owes(from) = max(0, −net(from))      // how much `from` owes in total in this group
owed(to)   = max(0,  net(to))        // how much `to` is owed in total
allowed    = 0 < X ≤ min(owes(from), owed(to))
```
In a couple this is simply "X ≤ what's owed". In groups it lets people repay whoever they actually paid
(not only the suggested pair) without anyone's balance flipping sign.
Partial settlements are just settlements with X below the maximum; there's no special case.

---

## 5. Splitting algorithms (TypeScript, `lib/money/split.ts`)

All functions take and return **integers in minor units** and guarantee `Σ shares = amount`.
Participants are processed in a **deterministic order**: the payer first (if participating), then the rest
by `joined_at`, then `id`.

### 5.1 Equal
```
n = number of participants
base = floor(amount / n)
remainder = amount − base × n        // 0 ≤ remainder < n
first `remainder` participants (in the order above) get base + 1, the rest get base
```
$10.00 = 1000 among A (payer), B, C → base 333, remainder 1 → **A 334, B 333, C 333**.
So the payer absorbs leftover cents; nobody is ever charged a cent more than the payer.
DB check: in `equal` expenses, max(share) − min(share) ≤ 1.

### 5.2 Exact (custom amounts)
- User types an amount per participant (parsed to minor units).
- Valid only if every share ≥ 0 and `Σ shares = amount` exactly. UI shows remaining/over in real time.
- Participants left at 0 are removed before saving. At least one share must be > 0.
- Helper buttons: "Split remaining equally" among participants with an empty field.

### 5.3 Percent
- User types percentages with up to 2 decimals → stored as **basis points** (integers, 33.33% = 3333).
- Valid only if `Σ bp = 10000`.
- Amounts via the **largest remainder method**:
  ```
  for each p: exact = amount × bp_p        (integer, no division yet)
              share_p = floor(exact / 10000)
              frac_p  = exact mod 10000
  leftover = amount − Σ share_p            // 0 ≤ leftover < number of participants
  give +1 to the `leftover` participants with the largest frac_p (tie → deterministic order)
  ```
  $10.01 = 1001 at 50% / 50% → exact 5,005,000 each → 500 + 500, leftover 1, fracs tie → payer gets
  501. Total 1001 ✓.

### 5.4 Editing an expense
- The edit form loads the current values (including `percent_bp` or exact amounts) and runs the same
  split functions on save.
- `update_expense` overwrites the expense row and **replaces all its split rows** (delete + insert) in one
  transaction; the deferred invariant check runs at commit, so a half-written state can never be seen.
- If the method is `exact` and the total changes, the user must re-balance the amounts before saving
  (no silent scaling). Switching method is allowed.
- Nothing about the old values is kept.

### 5.5 Parsing & formatting money
- `lib/money/parse.ts`: string → minor units using the **user's locale** separators (es-AR: `.` thousands,
  `,` decimals; en-US: the reverse) and the currency's `minor_units`. Rejects more decimals than allowed.
  Never uses `parseFloat`.
- `lib/money/format.ts`: minor units → display string with `Intl.NumberFormat`, converting via
  string/integer maths (not `/ 100` on floats).
- JS `number` is safe for integers up to 9,007,199,254,740,991, far above our max amount
  (99,999,999,999), so we don't need `BigInt` or a money library; a guard asserts `Number.isSafeInteger`.

---

## 6. Writes go through database functions (RPC)

Supabase's browser/server client can't run a multi-statement transaction. An expense = 1 expense row +
N split rows (and an edit replaces all of them); partial writes would corrupt balances. So **every financial write is a
Postgres function** called via `supabase.rpc(...)`, which runs in a single transaction:

| Function | Does |
|---|---|
| `create_group(name, type, currency, cover)` | Insert group + owner membership + activity. Returns group. |
| `update_group(id, …)` | Any active member (rename, type, cover); currency change only if no expenses/settlements (`currency-locked`). |
| `delete_group(id)` | Owner only, only when every balance is zero (`group-not-settled`). |
| `get_or_reset_invite(group_id, reset boolean)` | Any active member. Returns the group's link token and expiry (a new one if `reset` or expired; the old row gets `revoked_at`). |
| `preview_invite(token)` | Returns group name, member names and unclaimed placeholders (only if token valid) — for the join screen. |
| `accept_invite(token, claim_member_id?)` | Validates token (not expired/revoked), adds or claims membership (placeholder must be unclaimed; caller not already a member), logs activity. |
| `add_placeholder_member(group_id, name)` | Active member only. |
| `leave_group(group_id)` / `remove_member(member_id)` | Only if net balance = 0; sets `left_at`; if the owner leaves, ownership passes to the longest-standing active member (D9). |
| `create_expense(id, group_id, description, amount_minor, date, category, paid_by, method, splits jsonb, notes)` | Validates membership + all invariants, inserts expense + splits + activity. If `id` already exists with the same payload → returns it (idempotent). |
| `update_expense(id, expected_updated_at, description, amount_minor, date, category, paid_by, method, splits jsonb, notes)` | **Creator only** (`created_by_member_id` = caller's member row). Refuses if any old *or* new participant/payer has left the group. Refuses with `stale` if `updated_at ≠ expected_updated_at` (same expense saved from another device meanwhile). Overwrites the row, replaces splits, re-verifies invariants. No history written. |
| `delete_expense(id)` | **Creator only**; same left-member rule. Deletes the expense; splits cascade. No history written. |
| `record_settlement(id, group_id, from_member, to_member, amount_minor, settled_on, note)` | Caller must be an active member. **Locks the group row** (`select … for update`) so two simultaneous settlements can't both pass the limit, computes current nets, enforces §4.5, inserts the settlement. Idempotent on `id`. |
| `cancel_settlement(id)` | Recorder only; refused if either person has left the group (D21). Sets `cancelled_*`. |

**One lock for everything that moves balances.** `create_expense`, `update_expense`, `delete_expense`,
`record_settlement`, `cancel_settlement`, `leave_group` and `remove_member` all begin with
`select … from groups where id = $1 for update`. So in one group these run one at a time: a member can't
leave at the same instant an expense involving them is edited, and two settlements can't both slip under
the §4.5 limit.

Insights needs no database function: statistics are computed in the app from expenses read through RLS (D23).

**Errors.** Every refusal is raised with `message` = an error code, `detail` = JSON extras (e.g.
`{"max": 40000}`), `hint` = `quetro`. Money codes are the ones in `lib/money/errors.ts`; the database adds:
`not-authenticated`, `not-found` (also what outsiders get, so they learn nothing about a group), `stale`,
`split-invalid`, `not-owner`, `currency-locked`, `group-not-settled`, `invite-invalid`, `invite-expired`,
`already-member`, `placeholder-taken`, `immutable-field`, `settlement-immutable`.

Each function has a TypeScript twin in `lib/money/ledger.ts` that applies the same rules and returns the
same error codes (`lib/money/errors.ts`); it's the reference the database is tested against.

All are `security definer` with `set search_path = ''` (prevents search-path hijacking), first check
`auth.uid()` is an **active member** of the target group, and are executable only by the
`authenticated` role. Split amounts are computed in TypeScript; the database independently **re-verifies**
every invariant (sum, membership, non-negative, equal-split ≤ 1 cent spread, percent = 10000). Validation
also runs in the UI (Zod schemas shared between form and server action) for friendly messages.

---

## 7. Row Level Security (RLS)

RLS is **enabled on every table** in the `public` schema. Without a matching policy, Postgres returns
nothing — the safe default.

Helper (security definer, stable): `is_group_member(group_id) → boolean` — true if `auth.uid()` has
an active `group_members` row in that group. (`is_group_owner` similarly.)

| Table | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `currencies` | everyone authenticated | none |
| `profiles` | own row only (other people's names come from `group_members.display_name`, kept in sync when you rename yourself) | UPDATE own row, only `display_name`, `avatar_url`, `locale`, `default_currency` |
| `groups` | `is_group_member(id)` | via RPC only |
| `group_members` | `is_group_member(group_id)` | via RPC only |
| `group_invites` | none (tokens are never readable; members use `get_or_reset_invite`) | via RPC only |
| `expenses`, `expense_splits`, `settlements` | `is_group_member(group_id)` (splits via their expense) | via RPC only (no write policies; `revoke insert, update, delete … from authenticated`). Creator-only edit/delete is checked inside `update_expense` / `delete_expense`, and covered by tests. |
| `activity_events` | `is_group_member(group_id)` | none (written by RPCs) |

Notes:
- Members who **left** a group lose access to it (decision D8 — alternative: read-only access to history).
- Invite tokens are 32 random bytes (base64url) in a table with no access policy; `preview_invite` and
  `accept_invite` are the only way to use one, and both are rate-limited by Supabase's API limits.
- The Supabase **service role key** is never used in the app or shipped to the browser.
- **Automated tests** (`npm run db:test`, built in Phase 2): `supabase/tests/database.test.sql` signs in
  as fake users and checks 108 rules — the outsider gets zero rows from every table and view and every
  function refuses them; nobody (not even the owner) edits or deletes someone else's expense; nobody writes
  tables directly; settlements can't be rewritten even by the admin. `supabase/tests/crosscheck.ts` plays
  hundreds of random actions through both `lib/money/ledger.ts` and the database and requires the same
  outcome, the same error code and identical balances after every step. Everything runs in a transaction
  that is rolled back.

---

## 8. Edge cases — technical handling

| Edge case | Handling |
|---|---|
| Rounding (10.00 / 3, 50% of odd cents) | §5 algorithms; DB sum check guarantees no cent is lost or created. |
| Payer not a participant | Normal: payer has no split row → net +amount. |
| Payer is the only participant | Allowed; net effect 0. UI warning. |
| Participant/payer from another group | RPC + trigger check `member.group_id = expense.group_id`. |
| Participant/payer has left the group | New expenses/settlements require active members; existing history unaffected. |
| Duplicate participant | Impossible: PK `(expense_id, member_id)`. |
| Double submit / retry after timeout | Client-generated UUID; `create_expense` and `record_settlement` are idempotent. |
| Non-creator tries to edit/delete an expense (incl. group owner, crafted request) | `update_expense`/`delete_expense` reject it; no direct write access exists. |
| Edit/delete changes balances after settlements | Settlements unchanged; nets recompute and may flip sign (§4.3b). The UI previews resulting balances (computed client-side with the same functions) before saving. |
| Edit/delete involving a member who has left | Rejected — it would silently reopen a debt for someone no longer in the group. |
| Creator left / deleted account | Expense becomes read-only for everyone (no member matches `created_by_member_id`). |
| Same expense saved from two devices | `expected_updated_at` check → `stale` error → UI reloads. Not shown in history. |
| Edit removes a participant | Their split row is gone; their balance recalculates. |
| Delete | Row and splits removed; feed, balances, stats update; no undo. |
| Attempt to modify a settlement | Immutability trigger rejects anything but cancelling. |
| Cancel a settlement involving a member who has left | Rejected (D21) — it would reopen a debt for someone no longer in the group. |
| Leave/edit/settle at the same moment | Serialised by the group lock (§6). |
| Partial settlement | Ordinary settlement with a smaller amount. |
| Overpayment | Rejected by `record_settlement` (§4.5); the error includes the maximum allowed. |
| Two people record the same repayment at once | Group lock serialises them; the second is checked against the already-reduced debt. |
| In a 3+ group, paying someone other than the suggested person | Allowed within §4.5 limits; debts re-simplify afterwards. |
| Currency change with history | Blocked in `update_group`. |
| Leave/remove with non-zero balance | Blocked in RPC (computes net first). |
| Owner leaves | Ownership auto-passes to the longest-standing active member (D9). If nobody is left, the group is deleted. |
| Account deletion | `group_members.user_id` set null, `display_name` → "Former member", membership marked as left (so expenses involving them become read-only, like D21); ownership passes on; profile deleted; balances intact. |
| Placeholder claim | `accept_invite` with `claim_member_id`: only if placeholder has `user_id is null` and the user isn't already a member. |
| Invite expired / revoked / used up | `accept_invite` returns a typed error → friendly screen. |
| Amount overflow / huge typo | Check constraint max; UI confirm above a threshold. |
| Locale decimal ambiguity | Parser uses the user's locale only; preview of parsed value in the info box. |
| Dates & time zones | `expense_date` is a `date` chosen on the device; timestamps are `timestamptz` (UTC) displayed in local time. |
| Group deleted | Only owner, only when all nets are 0; cascades. |
| Very old/large groups | Lists paginated (cursor on `expense_date, id`); balances view is aggregate-only. |

---

## 9. Generated types
`supabase gen types typescript` produces `lib/supabase/database.types.ts` from the schema, so the
TypeScript code knows every table, column and RPC signature, and mismatches fail at build time.
