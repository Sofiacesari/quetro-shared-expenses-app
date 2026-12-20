# quetro.

**Money moves better together.** A private shared-expenses app for couples, friends and small groups.

Quetro is a responsive web app (installable on phones as a PWA) built with Next.js, TypeScript,
Tailwind CSS and Supabase.

## Status

**Live preview: https://quetro-one.vercel.app**

**All phases (0–8) done:** design system, the money core (exact splitting, balances, settle-up rules,
spending statistics; 99 tests), the Supabase database with its security rules (108 rule checks plus a randomized
cross-check), accounts, groups with invite links, expenses (add, edit, delete), settling up (full or partial
payments), Home, the activity history, insights, and installing it on your phone. An end-to-end test covers the
main flow, and every screen passes an accessibility scan. Launch checklist, backups and password resets:
`docs/OPERATIONS.md`. You can open:

| Page                   | What it shows                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/`                    | Home: your balance, who owes whom, Settle up / Mark as paid, recent activity                                |
| `/activity/insights`   | Where your money goes: by category, group and month                                                         |
| `/activity`            | Everything that happened, by day, filtered by group or type                                                 |
| `/groups`              | Your groups: create one, invite people, add / edit / delete expenses, balances & payments                   |
| `/preview/home`        | Home dashboard preview (demo data)                                                                          |
| `/preview/add-expense` | Interactive Add expense preview: equal / custom / percent splits, validation, "After this…" balance preview |
| `/design`              | The design system: colours, type, components                                                                |
| `/signup`, `/login`    | Create an account (no email confirmation) and log in                                                        |
| `/account`             | Your account: name, password, log out (signed-in only)                                                      |

## Documentation

- [Product spec](docs/PRODUCT_SPEC.md) — what Quetro does
- [Design system](docs/DESIGN_SYSTEM.md) — the visual identity, from [the moodboard](references/quetro-moodboard.png)
- [Data model](docs/DATA_MODEL.md) — database, money maths, security
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md) — architecture, decision log, roadmap

## Running it locally

Requires Node.js 22+.

```bash
npm install
npm run dev        # http://localhost:3000
```

Create `.env.local` with the dev project's public settings (Supabase → Project Settings → API keys):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

Other commands: `npm test` (money logic tests), `npm run lint`, `npm run typecheck`, `npm run build`,
`npm run db:test` (database tests on `quetro-dev`, needs `SUPABASE_ACCESS_TOKEN`), `npm run db:types`.

A friend forgot their password? See `supabase/admin/reset-password.sql`.

## Project layout

```
app/          pages (Next.js App Router)
components/   UI building blocks (brand, ui, money, expenses, settle)
lib/money/    exact money maths and rules: parse, format, split, balances, ledger — all whole-number cents
lib/supabase/ database clients, session handling, generated types
supabase/     database migrations and tests
scripts/      database test & type-generation scripts
docs/         planning documents
references/   moodboard
```
