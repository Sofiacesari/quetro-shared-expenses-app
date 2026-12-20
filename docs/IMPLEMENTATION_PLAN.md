# Quetro — Architecture & Implementation Plan

Related: [PRODUCT_SPEC](PRODUCT_SPEC.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [DATA_MODEL](DATA_MODEL.md)

---

## 1. Architecture

### 1.1 Stack (your proposal — confirmed, with small additions)
| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router), latest stable** | Pages, routing, server code and API in one project; first-class on Vercel. |
| Language | **TypeScript** (strict) | Catches mistakes (e.g. passing a string where an amount is expected) before they reach users. |
| Styling | **Tailwind CSS** with our design tokens | Fast to build, easy for you to read since it's close to CSS. |
| Database & auth | **Supabase** (Postgres + Auth + RLS) | Real relational database (needed for exact money maths and constraints), built-in auth, free tier. |
| Supabase in Next.js | `@supabase/ssr` | Official way to keep the login session in cookies for server rendering. |
| Validation | **Zod** | One schema validates the form in the browser and again on the server. |
| Forms | **React Hook Form** | Smooth forms with live validation (needed for split sums). |
| Icons | **Lucide** | Matches the thin, consistent moodboard icons. |
| UI primitives | **Radix UI** (dialog, select, popover) styled by us | Accessible behaviour (focus, keyboard) without imposing a look. |
| Charts | Small custom SVG components | Few charts, exact art direction, no heavy dependency (D11). |
| Tests | **Vitest** (money logic, components), **Playwright** (end-to-end flows), SQL tests against local Supabase (RLS) | Money and security are the two things that must never break. |
| Hosting | **Vercel** (Hobby) + **Supabase** (Free) | €0/month for personal use. |
| Code hosting / CI | **GitHub** + GitHub Actions | Lint, type-check and tests on every push; Vercel deploys previews automatically. |

### 1.2 How the pieces talk
```
 Phone / browser (PWA)
   │  HTML + React (Server Components render pages with data already in them)
   ▼
 Next.js on Vercel
   ├─ Server Components  → read data   ─┐
   ├─ Server Actions     → write data  ─┼─▶ Supabase client acting AS THE LOGGED-IN USER
   └─ proxy (proxy.ts)   → refresh login session        (cookie session, anon key only;
                                                     Next.js 16 renamed "middleware" to "proxy")
                                         │
                                         ▼
                               Supabase Postgres
                               ├─ RLS policies  (who can see what)
                               ├─ RPC functions (atomic, validated writes)
                               └─ views         (balances, stats)
```
Key point: Next.js never uses an all-powerful admin key. Every query runs *as the user*, so even if
the app code had a bug, Postgres RLS still blocks access to other people's groups.

**Reads**: Server Components query tables/views directly (RLS filters them).
**Writes**: forms call a Server Action → validates with Zod → calls a Postgres RPC → `revalidatePath`
refreshes affected pages. After an expense edit or delete, the group, Home, Activity and Insights pages are
revalidated, so every screen shows the recalculated balances.

### 1.3 Project structure
```
quetro/
├─ app/
│  ├─ (auth)/login, signup, reset-password/      # logged-out screens
│  ├─ (app)/                                     # logged-in shell (tab bar / sidebar)
│  │  ├─ page.tsx                                # Home dashboard
│  │  ├─ groups/ page.tsx, new/, [groupId]/ (page, balances/, settle/)  # group sheet opens over the page
│  │  ├─ expenses/ new/, [expenseId]/ (page, edit/)  # add, details, edit (creator only)
│  │  ├─ settlements/[settlementId]/page.tsx
│  │  ├─ activity/ page.tsx                      # History | Insights
│  │  └─ profile/ page.tsx
│  ├─ invite/[token]/page.tsx
│  ├─ design/page.tsx                            # dev-only component gallery
│  ├─ manifest.ts, icon.png, globals.css, layout.tsx
├─ components/
│  ├─ ui/          # Button, Card, Input, SegmentedControl, Avatar, Sheet, Toast, Skeleton…
│  ├─ money/       # Amount, HeroAmount, BalanceCard, BalanceText
│  ├─ expenses/    # ExpenseForm, ParticipantPicker, SplitEditor, CategoryPicker, ExpenseRow
│  ├─ groups/      # GroupCard, MemberBalanceRow, InviteSheet
│  ├─ settle/      # DebtRow, OutstandingDebtsList, SettleSheet, SettlementRow
│  ├─ charts/      # Donut, BarList, MonthlyBars
│  └─ brand/       # Wordmark, DuckMark
├─ lib/
│  ├─ money/       # parse, format, split, simplify  ← pure, 100% unit-tested
│  ├─ supabase/    # server.ts, client.ts, proxy.ts, database.types.ts
│  ├─ actions/     # server actions: expenses.ts (create, update, delete), settlements.ts (record, cancel), groups.ts, invites.ts
│  ├─ queries/     # read helpers: dashboard.ts, groups.ts, activity.ts, stats.ts
│  └─ validation/  # zod schemas shared by forms and actions
├─ supabase/
│  ├─ migrations/  # SQL: tables, constraints, RLS, functions, views
│  ├─ seed.sql     # demo data for local development
│  └─ tests/       # RLS & invariant tests
├─ tests/e2e/      # Playwright flows
├─ references/quetro-moodboard.png
└─ docs/
```

### 1.4 Environments
| Env | Database | URL |
|---|---|---|
| Local | Supabase CLI local stack (needs Docker) — or a separate free "quetro-dev" Supabase project if Docker is a hassle (D12) | `localhost:3000` |
| Preview | dev Supabase project | Vercel preview URL per branch |
| Production | prod Supabase project | e.g. `quetro.vercel.app` or your own domain |

Migrations are applied to dev first, then prod, from the same SQL files.

---

## 2. Decision log (final for v1)

Status key: **You** = decided/approved explicitly by you · **Adopted** = my recommendation, adopted as the
v1 default when you asked to proceed (any of these can still be changed — just say so).

| # | Decision | Final choice | Status |
|---|---|---|---|
| **D1** | Interface language & number format | English UI; per-user number format, default Argentine (`$1.260,50`). Strings kept in one place so Spanish can be added later. | Adopted |
| **D2** | Currencies | One currency per group, no conversion. | Adopted |
| **D3** | Placeholder members | Yes: add "Tomi" by name; he claims that member when he joins. | Adopted |
| **D4** | Login methods | Email + password. (Magic link dropped with D22.) Google later. | Adopted |
| **D5** | Invitations | Shareable link only (no invitation emails). | Adopted |
| **D6** | Who can edit/delete an expense | Only its creator. Edits overwrite; no edit history, versions or "edited by". | **You** |
| **D7** | Dashboard with several currencies | One total per currency, never mixed. | Adopted |
| **D8** | Access after leaving a group | Access ends. | Adopted |
| **D9** | Owner leaving | Ownership passes automatically to the longest-standing member (no transfer screen — simplicity pass, §2.1). | Adopted |
| **D10** | Accessible orange | `#E15611` brand orange for accents; `#C9480B` for buttons with text and `#A63B0B` for orange text (WCAG AA). | Adopted |
| **D11** | Charts | Small custom SVG charts. | Adopted |
| **D12** | Development database | Hosted Supabase "dev" project (no Docker needed). | Adopted |
| **D13** | Debt simplification | Always on. | Adopted |
| **D14** | Payers per expense | Exactly one. | Adopted |
| **D15** | Group covers | Curated icon + colour covers. | Adopted |
| **D16** | Balance preview | Inline summary above Save and inside the delete dialog. | Adopted |
| **D17** | Overpaying in a settlement | Blocked; partial payments always allowed. | Adopted |
| **D17b** | Who records a settlement | Either person involved. | Adopted |
| **D18** | What a settlement pays off | The total debt between two people, not a specific expense. | Adopted |
| **D19** | Mistaken settlements | The recorder cancels it; it stays visible, struck through. | **You** |
| **D20** | Deleting an expense | Permanent, after a confirmation. No undo in v1. | **You** |
| **D21** | Records involving a member who has left | Locked: such expenses can't be edited/deleted and such settlements can't be cancelled. | **You** (extended to settlements for consistency, see DATA_MODEL §8) |
| **D22** | Emails | None: no confirmation, no magic link, no email reset. It's for friends; an email sender needs a domain. Owner resets forgotten passwords with SQL. Can be added later. | **You** |
| **D23** | Spending statistics | Computed in the app from expenses read through RLS, not a `spending_stats` database function. A few friends' expenses are small; no extra migration on prod. Easy to move into the database later. | Adopted |
| **D24** | Category chart | Ranked horizontal bars in one colour instead of a donut: close amounts are easier to compare, and 9 category colours can't be told apart reliably by colour-blind people. Amounts and % are always printed. | Adopted |
| **D25** | Offline | The service worker keeps only the app's own files (scripts, styles, fonts, icons), never pages with groups or amounts. Offline, you get a "You're offline" screen rather than a read-only copy: no stale balances, and nothing private left on a shared or lost phone. Inside the app, navigations and saves wait and retry by themselves (Next.js `useOffline`). | Adopted |

### 2.1 Simplicity pass (keep the interface simple, no unnecessary admin)
Removed or simplified from earlier drafts:

| Was | Now |
|---|---|
| Group archiving | Removed. A group can be deleted by its owner once everyone is settled; otherwise it simply stays in the list. |
| Invite links with use limits, several links, revoke list | **One invite link per group**, valid 7 days. Any member can share it. "Reset link" makes a new one (the old one stops working). |
| Ownership transfer screen | Automatic (D9). The owner role only matters for: deleting the group, removing a member. |
| Owner "unlink placeholder" tool | Removed. The joining person confirms "This is me" before claiming. |
| Activity filters by type | Removed. Activity can be filtered by group only. |
| Insights "custom period" | Removed. This month · Last 3 months · This year. |
| Cancel reason for settlements | Removed. Cancel is one confirmation. |
| Group settings page | Merged into a simple "Group" sheet: name, cover, members, invite link (currency shown, editable only before the first expense). |

### 2.2 Verified: editing, deleting and cancelling stay consistent with balances
Before Phase 0 a scripted simulation (to become the Phase 1 unit/property tests) applied the rules in
DATA_MODEL §4–§5 to 3,000 random groups × 40 random actions (add / edit / delete expense, record
full or partial settlement within the §4.5 limit, cancel settlement) — 120,000 states. In every state:
- the group's net balances summed to exactly 0;
- editing or deleting an expense never changed any settlement;
- recording X moved the payer up by exactly X and the receiver down by exactly X, with no sign flip;
- cancelling a settlement returned both people's balances by exactly its amount;
- the simplified "who owes whom" list reproduced every member's net exactly, with at most n − 1 payments;
- equal and percent splits always summed to the amount (equal shares within 1 cent of each other).
All worked examples in the docs ($2,000 → $600 → $400 → 0; edit after partial settlement; $10.00 / 3;
$10.01 at 50/50) were reproduced exactly.

### Things only you can do (needed by Phase 0–1)
1. ~~Create a GitHub repository~~ — done: `Sofiacesari/quetro-shared-expenses-app`.
2. Create a free **Supabase** account and two projects: `quetro-dev` and `quetro-prod` (I'll guide you click-by-click).
3. Create a free **Vercel** account and connect it to the GitHub repo.
4. Decide on a domain (optional; `*.vercel.app` works).

---

## 3. Phased roadmap

Each phase ends with something you can open and use, plus passing tests. I'll pause for your review
at the end of every phase.

### Phase 0 — Foundation & design system
- Next.js + TypeScript + Tailwind + ESLint/Prettier, GitHub repo, CI (lint, type-check, tests).
- Design tokens from DESIGN_SYSTEM.md as CSS variables + Tailwind theme; Plus Jakarta Sans.
- Brand assets: SVG wordmark, duck mark, app icons.
- Core UI components (Button, Card, Input, SegmentedControl, Avatar, ListRow, TabBar, Sheet, Toast, Skeleton, HeroAmount).
- `/design` gallery page; static, non-functional mock of Home and Add expense with fake data to approve the look on your phone.
- Deploy to Vercel.

**Done when:** you open the Vercel link on your phone and the gallery/static screens match the moodboard's feel.

**Status: built** (Next.js 16, Tailwind 4). Pages: `/` Home preview, `/preview/add-expense` (interactive:
amount parsing, equal/custom/percent with live validation, summary before saving), `/design` gallery.
GitHub Actions runs lint, type-check, tests and build on every push. Remaining: **connect Vercel** (needs
your account — 5 minutes, guided). Brought forward from Phase 1 because the previews needed them:
`lib/money` format, parse, split and balances, with 40 tests.

### Phase 1 — Money core (pure logic, no UI)
- `lib/money`: parse, format, equal/exact/percent split, net balance, debt simplification *(first versions exist from Phase 0)*.
- Add the remaining pieces: exact-split validation helper, settlement limit checks in all UI paths, balance-effect preview for edits/deletes, and turn the pre-Phase-0 simulation (§2.2) into property tests.
- Exhaustive unit tests incl. property tests ("for 10,000 random inputs, shares always sum to the amount").

**Done when:** test suite green; every edge case in DATA_MODEL §5 & §8 has a test.

**Status: built.** Live preview: https://quetro-one.vercel.app
| File | Role |
|---|---|
| `lib/money/format.ts`, `parse.ts` | Exact text ↔ whole-cents conversion in the user's number format; percent formatting |
| `lib/money/split.ts` | Equal (payer absorbs rounding) and percent (largest remainder) splits |
| `lib/money/shares.ts` | `computeShares` — the single entry point that validates a form and returns exact shares |
| `lib/money/balances.ts` | Net balances, simplified debts, settlement limit |
| `lib/money/ledger.ts` | Reference model of every database rule: add / edit / delete expense (creator only, D6), record settlement (involved people, no overpaying, D17/D17b), cancel settlement (recorder only, D19), leave group (zero balance), locks for members who left (D21), idempotent creates |
| `lib/money/preview.ts` | "After this change…" and sign-flip detection for the save/edit/delete summaries (D16) |
| `lib/money/errors.ts`, `messages.ts` | Typed error codes shared with the future database functions, and all user-facing wording |

89 tests, including a seeded property test (800 random groups × 60 random actions) that checks after
every action: balances sum to zero; expense edits/deletes never touch settlements; settlements move
exactly their amount without flipping anyone; members who left stay at zero; simplified debts reproduce
every balance. It was confirmed to fail when a rule is deliberately broken. The Add expense preview now
validates through `computeShares` and shows the real "After this…" effect on your balances.
Phase 2's database tests will replay the same scenarios against Postgres and compare with `ledger.ts`.

### Phase 2 — Database, auth & security
- Migrations: all tables, constraints, invariant triggers, RLS policies, helper functions, balance views.
- Supabase Auth (email/password + magic link), profile auto-creation, login/signup/reset screens, session proxy, protected routes.
- RLS test suite (outsider sees nothing, non-member RPC calls fail).

**Done when:** you can sign up, log in, log out; RLS tests prove isolation.

**Status: built.**
| What | Where |
|---|---|
| Schema, security rules, write functions | `supabase/migrations/` (applied to `quetro-dev` and `quetro-prod`) |
| Database tests: 108 rule checks + randomized cross-check vs `ledger.ts` | `supabase/tests/`, `npm run db:test` |
| Generated database types | `lib/supabase/database.types.ts`, `npm run db:types` |
| Session refresh & protected pages | `proxy.ts`, `lib/supabase/session.ts` |
| Log in, sign up (no email confirmation, D22), change password, account page, log out | `app/(auth)/`, `app/account/`, `lib/auth-actions.ts` |
| Email links (unused while D22 holds; kept for later) | `app/auth/confirm/route.ts` |

The same migrations are applied to `quetro-prod` (identical tables, rules and functions). Email confirmation is
turned off in both projects (D22). If emails are wanted later: add an email sender (SMTP, needs a domain), turn
confirmation back on, and apply the branded templates in `supabase/email-templates.json`.

### Phase 3 — Groups & invitations
- Groups overview, create group, group sheet (name, cover, members, invite link), delete group when settled.
- One invite link per group (share via the phone's share sheet, reset), join screen, placeholder members & "This is me" claiming.
- Leave / remove member with zero-balance rule.

**Done when:** you create "Couple", your boyfriend joins via link from his phone.

**Status: built.**
| What | Where |
|---|---|
| Groups overview (my balance per group, empty state) | `app/groups/page.tsx` |
| Create group: name, type, curated cover, currency | `app/groups/new/`, `components/groups/GroupForm.tsx` |
| Group page: balance, members, invite card while you're alone | `app/groups/[id]/page.tsx` |
| Group settings: invite link (share · copy · reset), members, add someone by name, rename / cover / currency (locked after history), leave, delete (owner), remove member (owner) | `app/groups/[id]/settings/` |
| Join screen with "Are you Tomi?" claiming | `app/invite/[token]/`, `components/groups/JoinForm.tsx` |
| Server actions + friendly messages for every database refusal | `lib/groups/actions.ts`, `lib/supabase/errors.ts` |

Tested in two phone browsers against `quetro-dev`: sign up → create group → add "Tomi" by name → a signed-out
friend opens the link → signs up → joins as Tomi → rename by a non-owner → leave → owner deletes → old link
shows "doesn't work". `/` now opens Groups; the design preview of Home moved to `/preview/home`.

### Phase 4 — Expenses (add, edit, delete)
- Add expense sheet (amount input, payer, participants, three split methods with live validation, category chips, date, notes, balance-effect summary).
- Expense details; **edit** (same sheet, pre-filled) and **delete** with confirmation — creator only; idempotent create; stale-save protection.
- Group details screen with expense list (paginated).
- Tests: creator can edit/delete; other members and the owner cannot; splits replaced atomically; balances recalculate; settlements unchanged by edits.

**Done when:** real expenses with all three split types can be added, edited and deleted by their creator, balances update everywhere, and invariants hold.

**Status: built.**
| What | Where |
|---|---|
| Add / edit expense form: amount, description, payer, participants, equal / custom / percent, category, date, notes, live shares, "After this…" preview, warning when a balance would flip | `components/expenses/ExpenseForm.tsx`, `app/groups/[id]/expenses/new/`, `app/expenses/[id]/edit/` |
| Expense details: who paid, each share (and %), your impact, current debt with the payer, "Added by"; Edit / Delete for the creator only, blocked if someone involved left | `app/expenses/[id]/page.tsx` |
| Delete with a confirmation showing the effect | `components/expenses/DeleteExpenseButton.tsx` |
| Group expense list (newest first, 30 at a time) + Add expense button | `app/groups/[id]/page.tsx` |
| Loading a group into the money core's Ledger, so previews use the same rules as the database | `lib/expenses/queries.ts` |
| Save / delete actions with friendly errors (incl. "saved on another device meanwhile") | `lib/expenses/actions.ts` |

Tested in two phone browsers against `quetro-dev`: $2.000 equal split → Mateo owes $1.000; Mateo sees no Edit button
and `/edit` sends him back; Sofi edits to $1.000 while a second tab still has the old version → the second save is
refused; 70/30 percent split of $1.001 → $700,70 / $300,30; custom split blocks saving until it adds up; deleting
shows its effect first. Final balances in the database matched the hand calculation (−$700,30 / +$700,30).
The money tests for these rules (creator-only, atomic split replacement, settlements untouched by edits) are the
Phase 2 database tests and cross-check.

### Phase 5 — Balances & settling up (core feature)
- Group balance card; Balances & debts screen with outstanding debts ("Mateo owes Sofi $400").
- **Settle up / Mark as paid** sheet: pre-filled full amount, Full/Half chips, editable for partial, live "remaining after this", date, note.
- `record_settlement` with overpayment limit and concurrency lock; cancel settlement (recorder/owner).
- Settlement details; settlements in group history; leave-group uses real balances.
- Scripted tests for the brief's scenario: $2,000 equal split → $1,000 owed → $600 partial → $400 → zero; plus: editing the expense after a partial settlement leaves the settlement untouched and recalculates correctly.

**Done when:** you and your boyfriend can add an expense, pay back in parts, and see the debt reach zero, with full history visible.

**Status: built** (the Home part of Phase 6 was pulled forward, since Home is where debts are settled from).
| What | Where |
|---|---|
| Settle up / Mark as paid sheet: full amount pre-filled, Full / Half, partial amounts, "Remaining after this", date, note; can't pay more than is owed | `components/settle/SettleForm.tsx`, `app/groups/[id]/settle/` |
| Balances screen: outstanding debts (buttons only on debts that involve you), everyone's balance, payment history | `app/groups/[id]/balances/page.tsx` |
| Payment details; "Cancel payment" for whoever recorded it (stays in history, struck through) | `app/settlements/[id]/page.tsx`, `components/settle/CancelSettlementButton.tsx` |
| Group history mixes expenses and payments, newest first; "Settle up" button under the balance card | `app/groups/[id]/page.tsx`, `historyOf()` in `lib/expenses/queries.ts` |
| Settle up / Mark as paid from an expense you didn't pay for | `app/expenses/[id]/page.tsx` |
| Real Home: greeting, overall balance per currency, outstanding debts across groups with buttons, recent activity, Add expense (asks which group if you have several) | `app/page.tsx`, `lib/home.ts`, `app/expenses/new/` |
| Record / cancel actions | `lib/settlements/actions.ts` |

Tested in two phone browsers against `quetro-dev` (the brief's scenario): $2.000 equal → Mateo owes $1.000 →
typing $5.000 is blocked ("The most that can be paid back here is $1.000") → $600 with note → "$400 remaining" →
Sofi sees "Mateo owes you $400"; Sofi can't cancel Mateo's payment, Mateo can → back to $1.000, the cancelled
payment stays struck through; $600 again, then Sofi edits the expense to $3.000 → the payment is untouched and
Mateo owes $900 → Sofi marks $900 as paid → everyone settled, Home says "All settled up".

### Phase 6 — Home dashboard & activity
- ~~Home~~ (built in Phase 5).
- Activity history feed (all groups + per group): current expenses, settlements (cancelled ones struck through), member events, filters. No edit history.
- Empty/loading/error states everywhere.

**Done when:** after a week of real use, the Home screen answers "where do I stand?" at a glance.

**Status: built.**
| What | Where |
|---|---|
| Activity tab: History feed across all groups, grouped by day (Today / Yesterday / date); expenses as they are now with your impact, payments (cancelled ones struck through), people and group events | `app/activity/page.tsx`, `lib/activity.ts`, `components/activity/EventRow.tsx` |
| Filters: by group, and by Everything / Expenses / Payments / People; "Show older" | `app/activity/page.tsx` |
| "See all" from Home's recent activity and from a group's history (opens the feed filtered to that group) | `app/page.tsx`, `app/groups/[id]/page.tsx` |
| Error screen ("Something went wrong" · Try again · Go to Home) and a last-resort screen if the whole app fails | `app/error.tsx`, `app/global-error.tsx` |
| Empty states: no groups, no activity, nothing for a filter; loading skeletons on every screen | throughout |
| Times of day shown in Argentina time | `lib/dates.ts` |

Insights (statistics) appears as "Insights · soon" next to History until Phase 7.

Tested in two phone browsers against `quetro-dev`: empty Activity for a new account → after a couple group (join,
$2.000 expense, $600 payment) and a second trip group (expense, rename) the feed shows all of it newest first;
"Payments" shows only the payment; trip + Payments shows "Nothing here yet"; trip + People shows the rename; a
group's "See all" opens just that group; Mateo sees only the group he's in, from his side ("You paid Sofi",
"you owe $1.000"); an unknown payment link shows "Nothing here".

### Phase 7 — Insights (statistics)
- `spending_stats` RPC; Insights tab with period selector; by category (donut), by group (bars), by month (bars).

**Status: built.**
| What | Where |
|---|---|
| Insights: period (this month / last 3 months / this year), group chips (one "All groups" per currency, never converted), "My share" vs "Group total" for one group | `app/activity/insights/page.tsx` |
| Hero total with expense count; by category and by group as ranked bars with amount and % (D24); by month for the last 6 months or this year, tap a bar to read it, "See as a table" | `components/insights/RankedBars.tsx`, `components/insights/MonthBars.tsx` |
| The numbers: periods, my share vs total, months, percentages that add to 100 — payments never counted (D23) | `lib/insights/stats.ts` (+ 8 tests), `lib/insights/load.ts` |
| History / Insights switch shared by both Activity screens | `components/activity/ActivityHeader.tsx` |

Tested in two phone browsers against `quetro-dev` with expenses in August, November and December across two groups
plus a $500 payment: Sofi's share this month $13.000 (Travel 69% · Food 23% · Groceries 8%), last 3 months
$15.000, this year $15.500; tapping November reads $2.000; the couple group's total this year $13.000 vs her share
$6.500; Mateo sees only his $4.000. The payment changed none of the numbers. All matched the hand calculation.

### Phase 8 — PWA, polish & launch
- Web app manifest, icons, splash/theme colours, install prompt hint, offline read-only shell.
- Accessibility pass (contrast, focus, screen reader labels), reduced motion, desktop layout polish.
- Playwright e2e for the main flows on a mobile viewport; production Supabase project; backups note; production deploy.

**Done when:** installed on your and your friends' phones, used instead of Splitwise.

**Status: built** — what's left is yours: the launch checklist in `docs/OPERATIONS.md` (check Vercel's
production settings point at quetro-prod, then install it on your phones).
| What | Where |
|---|---|
| Installable app: PNG icons (192, 512, maskable, Apple), manifest with shortcuts (Add expense, Activity), theme colour | `app/manifest.ts`, `public/icons/`, `app/apple-icon.png`, `scripts/make-icons.mjs` |
| "Add Quetro to your home screen" card on Home (Install button on Android/Chrome, Share → Add to Home Screen steps on iPhone; hidden once installed or closed) | `components/pwa/InstallHint.tsx` |
| Service worker: app files cached, offline screen, never stores private pages (D25) | `public/sw.js`, `app/offline/page.tsx`, `components/pwa/ServiceWorker.tsx` |
| Offline strip in the app; navigations and saves retry by themselves | `components/pwa/OfflineBanner.tsx`, `next.config.ts` |
| Accessibility: axe scan of 20 screens → 0 violations. Darker secondary/tertiary text (all ≥ 4.5:1), active tab label in dark orange, selected category tile on the button orange, one main heading per screen | `app/globals.css`, `components/ui/TabBar.tsx`, `components/ui/TopBar.tsx` |
| Security headers (no framing, no sniffing, private referrer, no camera/mic/location) | `next.config.ts` |
| End-to-end test of the brief's scenario on a phone screen (sign-up, invite, split, over-limit blocked, partial payment, cancel by recorder only, edit after payment, settle to zero, history, insights) | `e2e/couple.spec.ts`, `npm run e2e` |
| Operations guide: launch checklist, password resets, backups, how to test | `docs/OPERATIONS.md` |

Checked: prod's database matches dev's exactly (tables, policies, function code fingerprint) and its auth settings
point at quetro-one.vercel.app; the e2e test passes (14 s); offline, a phone with the app installed shows "You're
offline" and recovers with Try again; on a laptop the app stays a centred phone-width column.

### Later (v1.x / v2)
Optional edit history / Undo for deletes · editing settlements · owner moderation of others' expenses · per-expense "paid back" status · photo covers & avatars (Storage) · Google login · realtime updates · push reminders · recurring expenses ·
multiple payers · shares split · receipts · CSV export · multi-currency · dark mode · Spanish UI.

---

## 4. Quality gates (every phase)
- `tsc` strict, ESLint, Prettier: zero errors.
- Unit tests for any money logic touched; RLS tests for any table/function touched.
- Screens checked at 375px (phone) and 1280px (desktop) against DESIGN_SYSTEM.md.
- No secrets in the repo (`.env.local` git-ignored; only the public anon key in the browser).
- Each phase delivered on its own branch with a short summary of what changed and how to test it.

## 5. Risks & mitigations
| Risk | Mitigation |
|---|---|
| Money bugs erode trust | Integer money, DB invariants, property tests, deterministic rounding. |
| Data leak between groups | RLS on every table, writes only via checked RPCs, automated isolation tests. |
| Supabase Free pauses projects after ~1 week of no activity | Normal use prevents it; if paused, one click to resume. Upgrade only if it becomes annoying. |
| Locale confusion with `1.260` vs `1,260` | Explicit number-format setting + parsed preview before saving. |
| Scope creep | Strict phase boundaries; "Later" list. |
