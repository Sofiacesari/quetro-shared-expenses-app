# quetro.

**Money moves better together.** A private shared-expenses app for couples, friends and small groups.

Quetro is a responsive web app (installable on phones as a PWA) built with Next.js, TypeScript,
Tailwind CSS and Supabase.

## Status

**Phase 0 — Foundation & design system.** No accounts or database yet. You can open:

| Page                   | What it shows                                                                  |
| ---------------------- | ------------------------------------------------------------------------------ |
| `/`                    | Home dashboard preview (demo data)                                             |
| `/preview/add-expense` | Interactive Add expense preview: live amounts, equal / custom / percent splits |
| `/design`              | The design system: colours, type, components                                   |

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

Other commands: `npm test` (money logic tests), `npm run lint`, `npm run typecheck`, `npm run build`.

## Project layout

```
app/          pages (Next.js App Router)
components/   UI building blocks (brand, ui, money, expenses, settle)
lib/money/    exact money maths: parse, format, split, balances — all whole-number cents
docs/         planning documents
references/   moodboard
```
