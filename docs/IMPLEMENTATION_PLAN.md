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
   └─ middleware         → refresh login session        (cookie session, anon key only)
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
│  │  ├─ groups/ page.tsx, new/, [groupId]/ (page, balances/, settle/, settings/)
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
│  ├─ supabase/    # server.ts, client.ts, middleware.ts, database.types.ts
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

## 2. Decisions that need your approval

My recommendation is marked ✅. Reply with the number and "ok" or your alternative.

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | **Interface language & number format** | (a) English UI, numbers in your chosen locale (default Argentine `$ 1.260,50`); (b) Spanish UI; (c) both (i18n from day one, more work) | ✅ (a) English UI + per-user number format setting. Strings kept in one place so Spanish can be added later. |
| **D2** | **Currencies** | One currency per group, no conversion / multi-currency inside a group | ✅ One per group in v1 (ARS, USD, EUR, … selectable). Dashboard totals shown per currency. |
| **D3** | **Placeholder members** (add "Tomi" before he has an account, he claims it later) | Yes / No | ✅ Yes — essential for trips with people who never sign up. Moderate extra work, designed in already. |
| **D4** | **Login methods** | Email+password · + magic link · + Google | ✅ Email+password + magic link. Google sign-in later (needs Google Cloud setup). |
| **D5** | **Invitations** | Shareable link (WhatsApp etc.) vs. invite by email | ✅ Link only in v1 (no email-sending service needed). |
| **D6** | **Who can edit/delete an expense** | — | ✔️ **Decided by you:** only its creator. Edits overwrite; no edit history, versions or "edited by"; deletes are permanent. |
| **D7** | **Dashboard with several currencies** | Separate total per currency vs. only "main" currency | ✅ Separate totals, never mixed. |
| **D8** | **Access after leaving a group** | Lose access vs. keep read-only history | ✅ Lose access (simpler, more private). |
| **D9** | **Owner leaving** | Must transfer first vs. auto-transfer to oldest member | ✅ Must transfer first. |
| **D10** | **Accessible orange** | Exact `#E15611` on buttons vs. one shade deeper `#C9480B` for buttons/orange text | ✅ Deeper shade for text-bearing elements (passes WCAG AA; visually near-identical). |
| **D11** | **Charts** | Custom SVG vs. a chart library (Recharts) | ✅ Custom SVG (3 simple chart types, total design control). |
| **D12** | **Local dev database** | Supabase CLI + Docker vs. a hosted "dev" Supabase project | ✅ Hosted dev project if you don't already use Docker — fewer moving parts for you. |
| **D13** | **Debt simplification** | Always on vs. per-group toggle | ✅ Always on in v1 (for 2–6 people it's what everyone expects). |
| **D16** | **Balance preview when saving/editing/deleting an expense** | Inline summary above the Save button vs. separate confirm screen | ✅ Inline summary ("After this change Mateo owes you $1,200"); the delete dialog shows the same. |
| **D17** | **Overpaying in a settlement** | Block amounts above the outstanding debt vs. allow with a warning | ✅ Block. Partial payments are always allowed. |
| **D17b** | **Who can record a settlement** | Either person involved · any group member | ✅ Either person involved ("I paid" or "Mark as paid"); the other sees it in Activity with "recorded by". |
| **D18** | **What a settlement pays off** | The total debt between two people vs. a specific expense | ✅ The total debt (Splitwise model). Simple and correct with partial payments; per-expense "paid back" badges can come later. |
| **D19** | **Mistaken settlements** | Recorder can *cancel* (stays visible, struck through) · recorder can delete outright · recorder can edit | ✅ Cancel (stays visible). Settlements are money that actually moved, so a visible record helps avoid "did you pay me?" confusion. |
| **D20** | **Deleting an expense** | Permanent delete with confirmation · trash with Undo for a few seconds | ✅ Permanent delete with confirmation (matches "no history"). An Undo toast can be added later. |
| **D21** | **Expenses involving a member who has left** | Locked (can't be edited/deleted) · editable anyway | ✅ Locked — otherwise an edit could silently put a debt on someone who already settled and left. |
| **D14** | **Single payer per expense** | Single vs. multiple payers | ✅ Single in v1 (matches moodboard); schema can extend later. |
| **D15** | **Group covers** | Curated icon+colour covers vs. photo upload | ✅ Curated covers in v1; photo uploads (Supabase Storage) in a later phase. |

### Things only you can do (needed by Phase 0–1)
1. Create a **GitHub** repository for the code (I can prepare the offer/form for you).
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

### Phase 1 — Money core (pure logic, no UI)
- `lib/money`: parse, format, equal/exact/percent split, net balance, debt simplification.
- Exhaustive unit tests incl. property tests ("for 10,000 random inputs, shares always sum to the amount").

**Done when:** test suite green; every edge case in DATA_MODEL §5 & §8 has a test.

### Phase 2 — Database, auth & security
- Migrations: all tables, constraints, invariant triggers, RLS policies, helper functions, balance views.
- Supabase Auth (email/password + magic link), profile auto-creation, login/signup/reset screens, session middleware, protected routes.
- RLS test suite (outsider sees nothing, non-member RPC calls fail).

**Done when:** you can sign up, log in, log out; RLS tests prove isolation.

### Phase 3 — Groups & invitations
- Groups overview, create/edit group, group settings, archive.
- Invite links (create, copy/share via native share sheet, revoke), join screen, placeholder members & claiming.
- Leave / remove member with zero-balance rule.

**Done when:** you create "Couple", your boyfriend joins via link from his phone.

### Phase 4 — Expenses (add, edit, delete)
- Add expense sheet (amount input, payer, participants, three split methods with live validation, category chips, date, notes, balance-effect summary).
- Expense details; **edit** (same sheet, pre-filled) and **delete** with confirmation — creator only; idempotent create; stale-save protection.
- Group details screen with expense list (paginated).
- Tests: creator can edit/delete; other members and the owner cannot; splits replaced atomically; balances recalculate; settlements unchanged by edits.

**Done when:** real expenses with all three split types can be added, edited and deleted by their creator, balances update everywhere, and invariants hold.

### Phase 5 — Balances & settling up (core feature)
- Group balance card; Balances & debts screen with outstanding debts ("Mateo owes Sofi $400").
- **Settle up / Mark as paid** sheet: pre-filled full amount, Full/Half chips, editable for partial, live "remaining after this", date, note.
- `record_settlement` with overpayment limit and concurrency lock; cancel settlement (recorder/owner).
- Settlement details; settlements in group history; leave-group uses real balances.
- Scripted tests for the brief's scenario: $2,000 equal split → $1,000 owed → $600 partial → $400 → zero; plus: editing the expense after a partial settlement leaves the settlement untouched and recalculates correctly.

**Done when:** you and your boyfriend can add an expense, pay back in parts, and see the debt reach zero, with full history visible.

### Phase 6 — Home dashboard & activity
- Home: greeting, overall balance per currency, you owe / owed, **outstanding debts list with Mark as paid / Settle up buttons**, recent activity, FAB.
- Activity history feed (all groups + per group): current expenses, settlements (cancelled ones struck through), member events, filters. No edit history.
- Empty/loading/error states everywhere.

**Done when:** after a week of real use, the Home screen answers "where do I stand?" at a glance.

### Phase 7 — Insights (statistics)
- `spending_stats` RPC; Insights tab with period selector; by category (donut), by group (bars), by month (bars).

### Phase 8 — PWA, polish & launch
- Web app manifest, icons, splash/theme colours, install prompt hint, offline read-only shell.
- Accessibility pass (contrast, focus, screen reader labels), reduced motion, desktop layout polish.
- Playwright e2e for the main flows on a mobile viewport; production Supabase project; backups note; production deploy.

**Done when:** installed on your and your friends' phones, used instead of Splitwise.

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
