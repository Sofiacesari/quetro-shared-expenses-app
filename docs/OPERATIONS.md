# Running Quetro

Plain-language notes for keeping Quetro working for you and your friends.

## Where things live

| What | Where |
|---|---|
| The app people use | https://quetro-one.vercel.app (Vercel deploys every push to `main`) |
| Real data | Supabase project **quetro-prod** |
| Test data | Supabase project **quetro-dev** — the app on your computer and the automatic tests use this one |
| Code | github.com/Sofiacesari/quetro-shared-expenses-app |

## Launch checklist

1. **Vercel → Project → Settings → Environment Variables (Production):** `NEXT_PUBLIC_SUPABASE_URL` is the
   **quetro-prod** URL (`https://wqxkrbmbgrmvmekuoqyx.supabase.co`) and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is
   quetro-prod's **publishable** key. Never the secret / service_role key.
2. Open https://quetro-one.vercel.app on your phone, sign up, create a group, and send the invite link to Mateo.
3. **Install it:** iPhone — open in Safari, Share → *Add to Home Screen*. Android — Chrome shows **Install** (or
   menu → *Install app*). Quetro's Home also shows these steps until you install or close the card.
4. Add a real expense together and check both phones show the same balance.

Already verified (Phase 8): prod's database is identical to dev's (same tables, rules and functions), it allows
sign-up without email confirmation, passwords need 8+ characters, and its site address is quetro-one.vercel.app.

## Forgotten passwords

Quetro sends no emails (D22). Use `supabase/admin/reset-password.sql` in quetro-prod's SQL Editor, then tell your
friend the new password; they can change it in Profile → Change password.

## Backups

- **Free Supabase projects pause after about a week without any use.** Using Quetro keeps it awake; if it ever
  pauses, open the Supabase dashboard and press *Restore*. Nothing is lost.
- Check **Supabase → quetro-prod → Database → Backups** for what your plan includes; the free plan doesn't give you
  backups you can download.
- To keep your own copy (once a month is plenty), on a computer with Node.js:
  ```bash
  npx supabase login
  ```
  ```bash
  npx supabase db dump --project-ref wqxkrbmbgrmvmekuoqyx --data-only -f quetro-backup.sql
  ```
  It asks for the database password (Supabase → Project Settings → Database). Keep the file private: it holds
  everyone's expenses. Don't commit it.

## Checking a change before it goes live

| Check | Command | Uses |
|---|---|---|
| Money rules (99 tests) | `npm test` | nothing online |
| Types, style | `npm run typecheck`, `npm run lint` | nothing online |
| Database rules (108 checks) | `npm run db:test` | quetro-dev |
| Main flow on a phone screen | `npm run build && npm start`, then `npm run e2e` | quetro-dev |

`npm run e2e` signs up fresh test users each run (`e2e-…@quetro.test`); remove them afterwards with
`supabase/admin/e2e-cleanup.sql` in **quetro-dev's** SQL Editor. Never run the tests against prod.

GitHub runs the first three on every push (CI).

## Offline and updates

- The app's files are kept on the phone so it opens fast, but balances are **always read live** — with no
  connection you see "You're offline" instead of possibly stale numbers (D25). Inside the app, a dark strip says
  you're offline; whatever you were doing (opening a screen, saving) waits and finishes by itself when you're back.
- After a deploy, phones pick up the new version the next time Quetro is opened.
- App icons are generated from the duck: `npm run icons`.
