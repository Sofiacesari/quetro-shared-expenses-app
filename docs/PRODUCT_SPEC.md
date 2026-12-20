# Quetro — Product Specification

> **Money moves better together.**
> A private shared-expenses app for couples, friends and small groups.

Status: **v1.0 — final for v1** (decision log: IMPLEMENTATION_PLAN.md §2)

> **Key decisions:** the person who created an expense can **edit** or **delete** it. Changes simply
> overwrite the expense — there is no edit history, version history or "edited by" label. Balances
> recalculate automatically. **Settling debts** ("Settle up" / "Mark as paid", full or partial) stays a
> core feature, and settlements are separate records that expense edits never change.

---

## 1. Product summary

Quetro tracks shared spending inside small, private groups (2–10 people) and tells every
member, at all times, exactly who owes whom. It replaces a paid Splitwise subscription
for a known circle of people: a couple, a flat, a group of friends, a trip.

### Who it's for
| Persona | Typical use |
|---|---|
| **Couple** (2 people) | Groceries, rent, dinners. Mostly equal splits, sometimes custom. Settle monthly. |
| **Friends** (3–8) | Dinners, gifts, nights out. Not everyone takes part in every expense. |
| **Trip** (2–10, temporary) | Flights, hotel, transport. Lots of expenses in a short time, settled at the end. |
| **Apartment** (2–5) | Recurring bills, cleaning supplies. Long-lived group. |

### Product principles
1. **Correct before pretty.** Balances must always be right to the cent. Trust is the product.
2. **Fast to add.** Adding a typical expense should take under 10 seconds on a phone.
3. **Calm and clear.** You can see what you owe or are owed in one glance, without reading a spreadsheet.
4. **Private by default.** Only group members can see a group's data. Nobody can browse other users.
5. **Expenses stay simple.** An expense always shows its current, correct information. Its creator can fix or delete it; there's no visible edit trail to clutter the history.
   Settling a debt adds a separate settlement record and never touches an expense.
6. **Debts are always visible.** Anyone can see at a glance who still owes whom, and how much.

### Non-goals for v1
- Real payments, bank connections, or payment processing.
- Converting between currencies (one currency per group).
- Edit history / version history / "edited by" labels.
- Editing settlements (a mistaken settlement is cancelled instead — §3.8).
- Editing or deleting expenses created by someone else.
- Receipt scanning / photo uploads.
- Recurring expenses.
- Public sign-up marketing site, social features, ads.
- Native iOS/Android apps (it's a responsive web app that can be installed as a PWA).

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Group** | A private space with members, a currency and an expense history. |
| **Member** | A person inside a group. Usually linked to a user account; can also be a *placeholder* (see §3.3). |
| **Expense** | Something one member paid for, shared by one or more members. |
| **Payer** | The member who paid the expense. |
| **Participants** | The members who share the cost. The payer may or may not be one of them. |
| **Split** | One participant's share of an expense, stored as an exact amount. |
| **Settlement** | A recorded repayment from one member to another ("Mateo paid Sofi $240"). Can be full or partial. Stored separately from expenses. |
| **Outstanding debt** | What one member still owes another after all expenses and settlements. |
| **Cancelled settlement** | A settlement marked as a mistake by the person who recorded it. Still visible in history (struck through) but no longer counts toward balances. |
| **Net balance** | For one member in one group: *what they paid* minus *what they consumed*. Positive = is owed money; negative = owes money. |
| **Suggested repayments** | The smallest set of "A pays B" transfers that brings everyone in a group to zero. |

---

## 3. Functional requirements

### 3.1 Authentication & accounts
- Sign up and log in with **email + password**. Quetro sends **no emails** (decision D22): signing up logs
  you in straight away, with no confirmation step. Groups stay private because joining needs an invite link.
- Forgot password: the app owner resets it (`supabase/admin/reset-password.sql`); you can change your own
  password in Account. Magic links and email resets can come back later by adding an email sender.
- Sessions persist on the device (stay logged in), with log-out available in Profile.
- Profile: display name, avatar (initials by default; photo upload optional later), preferred locale/number format, default currency for new groups.
- Account deletion: the user's personal data is removed; their past expenses remain in groups under "Former member" so other people's balances stay correct.

### 3.2 Groups
- Create a group with: **name**, **type** (Couple, Friends, Trip, Apartment, Holidays, Other), **currency** (ISO code, e.g. ARS, USD, EUR), optional cover (an icon/colour from a small curated set; photos later).
- The creator becomes the group **owner**.
- Members can see: all expenses (in their current state), settlements, balances and activity of the group.
- The group's currency can be changed **only while it has no expenses or settlements**.
- A group can be **deleted** only by its owner and only when all balances are zero. (No archiving in v1 — finished groups simply stay in the list.)

### 3.3 Membership & invitations
- Access is **invitation-only**. There is no way to search for or discover groups or users.
- A member invites others with a **shareable invite link** (e.g. sent by WhatsApp). The link:
  - contains a long random token,
  - expires after 7 days,
  - is **one link per group**, which any member can share; "Reset link" replaces it (the old one stops working).
- Opening the link → log in / sign up → confirm "Join *Trip to BA*?" → you're a member.
- **Placeholder members** (decision D3): you can add "Tomi" by name before Tomi has an account, assign him expenses, and later send Tomi an invite that lets him *claim* that placeholder, inheriting its history. The person joining confirms "This is me" before claiming.
- A member can **leave** a group only when their net balance is zero.
- The owner can **remove** a member only when that member's balance is zero. If the owner leaves, ownership passes automatically to the longest-standing member (D9). Removed/left members stay visible in history ("Lucia (left)").
- Roles: `owner` and `member`. Every member can add expenses and record settlements. **Only the person who created an expense can edit or delete it** — not other members, not the group owner (decision D6). Only the person who recorded a settlement can cancel it. Any member can rename the group, change its cover and share the invite link. The owner role exists only to delete the group and remove members — there are no other admin tools.

### 3.4 Expenses
Fields:

| Field | Rules |
|---|---|
| Description | Required, 1–80 characters. |
| Amount | Required, > 0, max 999,999,999.99 (in group currency). Entered in the group currency only. |
| Date | Required, defaults to today. Calendar date (no time). Future dates allowed with a soft warning. |
| Category | Required, defaults to "Other" (or smart default from last use). One of the 9 categories in §3.6. |
| Group | Required. Fixed after creation (an expense can't be moved between groups in v1). |
| Paid by | Required. Exactly one member of the group (multiple payers → later). |
| Participants | Required, at least one member. Independent from the payer. |
| Split method | `Equal`, `Custom amounts`, or `Percentages`. |
| Notes | Optional, up to 500 characters. |

- **Payer and participants are independent.** Example: Sofi pays $1,200 for a hotel; Mateo, Lucia and Tomi share it; Sofi's share is $0.
**Editing**
- The **creator** of an expense can edit every field except the group: description, amount, date, category, payer, participants, split method, amounts/percentages, notes.
- Saving an edit **overwrites** the expense. The old values are not kept or shown anywhere — no edit history, no version list, no "edited" or "edited by" label.
- Splits are recalculated from the new values with the same rules as when adding (§3.5).
- Other members see the expense in its new state; it keeps its position in lists by its date.
- Before saving, the form shows the effect on balances ("After this change Mateo owes you $1,200").

**Deleting**
- The **creator** can delete an expense after a confirmation dialog ("Delete *Groceries · $2,000*? Balances will be recalculated. This can't be undone.").
- A deleted expense is removed completely: it disappears from lists, activity and statistics.
- There is no undo or trash in v1.

**For everyone else**
- Members who didn't create an expense see it read-only; the Edit/Delete buttons are not shown to them, and the database refuses such changes anyway.

**Effect on balances and settlements**
- Balances, outstanding debts, the dashboard and Insights **recalculate automatically** after any add, edit or delete.
- **Settlements are never changed by expense edits.** If Mateo already paid Sofi $1,000 and Sofi then lowers the expense, the $1,000 settlement stays exactly as recorded; the balances simply recalculate (and may now show that Sofi owes Mateo something back). The edit/delete confirmation shows this in advance.
- Settling a debt never changes or hides an expense (§3.8).

### 3.5 Split methods
1. **Equal** — amount divided equally among the selected participants. Rounding leftovers (e.g. $10.00 / 3) are assigned deterministically (see DATA_MODEL §5).
2. **Custom amounts** — each participant gets an exact amount. The form shows "$X left to assign" live and blocks saving until the amounts add up exactly to the total.
3. **Percentages** — each participant gets a percentage (up to 2 decimals). Must add up to exactly 100%. Amounts are computed exactly with no lost cents.

All three methods produce the same thing in the database: one **exact amount per participant**. Balances only ever use those stored amounts.

### 3.6 Categories
Fixed list for v1, each with an icon:

| Key | Label | Icon (Lucide) |
|---|---|---|
| `food` | Food & restaurants | `utensils` |
| `groceries` | Groceries | `shopping-basket` |
| `transport` | Transport | `car` |
| `travel` | Travel | `plane` |
| `home` | Home | `house` |
| `entertainment` | Entertainment | `ticket` / `martini` |
| `shopping` | Shopping | `shopping-bag` |
| `health` | Health | `heart-pulse` |
| `other` | Other | `circle-ellipsis` |

### 3.7 Balances
- Each member's **net balance** per group = total they paid (expenses + settlements sent) − total of their shares (splits + settlements received).
- The sum of all net balances in a group is **always exactly zero** (enforced by the database).
- Balances are **derived, never typed in**. They are recomputed from expenses and settlements every time they're read, so they update automatically whenever an expense is added, edited or deleted, or a settlement is recorded or cancelled.
- Each group shows **suggested repayments**: the minimum list of "A pays B $X" transfers that settles everyone (debt simplification).
- From the user's point of view, the app shows "**You owe $X**" / "**You are owed $X**" / "**All settled up**".

### 3.8 Settling debts (core feature)
Settling up is how a debt goes back to zero. It **adds a separate settlement record**; the original
expenses stay exactly as they were.

**Example (couple):**
1. Sofi adds "Groceries · $2,000", paid by Sofi, split equally with Mateo.
   → *Mateo owes Sofi $1,000.*
2. Mateo pays back $600 by bank transfer. Sofi taps **Mark as paid**, changes the amount to $600, confirms.
   → A settlement "Mateo → Sofi · $600 · Dec 20" is recorded. *Mateo owes Sofi $400.*
3. Later Mateo pays the rest. Sofi taps **Mark as paid** (pre-filled with $400), confirms.
   → *All settled up.* The groceries expense and both settlements remain in the history.

**Each settlement records:**
| Field | Rules |
|---|---|
| Who paid (from) | The member who owed money. |
| Who received (to) | The member who was owed. Must differ from "who paid". |
| Amount | > 0, partial amounts welcome. Defaults to the full outstanding amount. **No overpaying** in v1 (decision D17): in a couple, at most what's owed; in a group, at most what the payer owes in total *and* what the receiver is owed in total, so nobody's balance flips. |
| Date | Defaults to today; can be set to the actual payment date. |
| Note | Optional ("Bank transfer", "Cash"). |
| Recorded by | Automatic: who entered it. |

**Where you can settle:**
- **Home → Outstanding debts**: every person you owe / who owes you, each with a button —
  "**Mark as paid**" when they owe you (you received money), "**Settle up**" when you owe them (you paid).
- **Group → Balances**: every outstanding debt in the group, with the same buttons.
- **Member balance row**: tap a person to see your debt with them and settle.

**Rules:**
- Either side can record it: the person who paid ("I paid Sofi") or the person who received ("Mark as paid"). The other person sees it in the activity feed with who recorded it.
- **Partial settlements** are normal: the outstanding amount just goes down. Any number of partial payments is allowed.
- Settlements are **separate records**: they never point to, change or get changed by an expense. Editing or deleting an expense leaves every settlement exactly as recorded.
- Settlements **cannot be edited**. A settlement recorded by mistake can be **cancelled** by the person who recorded it (decision D19); it stays in history struck through and the debt goes back up. A settlement involving someone who has left the group can't be cancelled (D21).
- Settlements are never shown as spending (they're excluded from Insights).
- No real money moves. The app only records that it happened.

**Outstanding debts — what "who owes whom" means:**
- In a **couple** it's exactly the difference between the two: "Mateo owes you $400".
- In a **group of 3+** the app shows the simplest set of payments that clears everyone (debt simplification, decision D13).
  Example: if Lucia owes Sofi $100 and Sofi owes Mateo $100, the app suggests "Lucia pays Mateo $100" (one payment instead of two).
  Settling records who actually paid whom, and the debts update.
- Debts are tracked **per person, not per expense** (decision D18): a $600 payment reduces Mateo's total debt to Sofi; it isn't tied to a particular expense. The expense details screen shows the expense itself plus the current outstanding debt between the people involved.

### 3.9 Home dashboard
Priority order (top to bottom):
1. Greeting + avatar.
2. **Overall balance card**: net across all groups, with "You owe" and "You are owed" totals. If the user has groups in several currencies, one figure per currency (decision D7).
3. **Outstanding debts**: one row per person and group — avatar, "Mateo owes you $400 · Couple" or "You owe Lucia $150 · Trip" — with a **Mark as paid** / **Settle up** button. Hidden when everything is settled ("All settled up ✓").
4. **Recent activity** across all groups (last 5–10): expenses with category icon, description, group, amount, date and *your* impact (e.g. "you owe $1,000"); settlements shown as "Mateo paid you $600".
5. **Add expense** primary floating button (always reachable).

### 3.10 Statistics ("Insights")
- Period selector: this month / last 3 months / this year.
- **By category**: breakdown of *your share* of spending (donut or horizontal bars).
- **By group**: your share per group.
- **By month**: bar chart of your share per month (last 6–12 months).
- Toggle: "My share" (default) vs "Group total" when viewing a single group.
- Settlements are **excluded** from spending stats (they are repayments, not spending).
- Amounts are per currency; no conversion.

### 3.11 Activity history
- Chronological feed (per group and across all groups) of current expenses and all settlements, plus member joined/left/removed and group renamed.
- Expenses appear **as they currently are**: an edited expense just shows its new values (no "edited" marker); a deleted expense is no longer listed.
- Each item: actor, action, object, amount, time ("Sofi added *Groceries* · $2,000 · 2h ago", "Mateo paid Sofi $600 · recorded by Sofi").
- Expenses and settlements look clearly different (settlements use a "↔" repayment icon and green/neutral styling) so the history reads as: *spent → paid back*.
- Cancelled settlements stay in place, struck through, with "Cancelled by … on …".
- Filter by group.

---

## 4. Screens & navigation

### 4.1 Navigation model (mobile first)
Bottom tab bar with 4 tabs, matching the moodboard:

```
┌──────────────────────────────────────────────┐
│  Home   │  Groups   │  Activity   │  Profile │
└──────────────────────────────────────────────┘
          + floating "Add expense" pill on Home / Group screens
```

- **Activity** holds two segments: **History** (feed) and **Insights** (statistics). The moodboard uses a bar-chart icon for this tab, which fits both.
- "Add expense" opens as a full-screen sheet on mobile (moodboard screen 2) and a centered dialog on desktop.
- On desktop (≥1024px) the tab bar becomes a left sidebar and content is centred with a max width; the group detail page can show balances in a right column.

### 4.2 Screen inventory

| # | Screen | Route | Reached from | Key content |
|---|---|---|---|---|
| 1 | Login / Register | `/login`, `/signup`, `/reset-password` | Logged-out entry, invite link | Logo + tagline, email/password, magic-link option. |
| 1b | Join group | `/invite/[token]` | Invite link | Group name, who invited you, member avatars, "Join". If a placeholder exists: "Are you Tomi?" |
| 2 | Home dashboard | `/` | Tab | §3.9 |
| 3 | Add / edit expense | `/expenses/new?group=…`, `/expenses/[id]/edit` | FAB, group screen, expense details (creator only) | Big amount input, description, paid by, participants (avatars with check), split type segmented control, live per-person preview, category chips, balance-effect summary, save. Edit mode pre-fills everything and adds "Delete expense" at the bottom. |
| 4 | Expense details | `/expenses/[id]` | Any expense row | Amount, payer, date, category, each participant's share, your impact, current outstanding debt between you and the payer (with Settle button), "Added by Sofi". **Edit** and **Delete** buttons only for the creator. |
| 5 | Groups overview | `/groups` | Tab | Group cards (cover, name, member count, your balance in the group), create group (+). |
| 5b | Create group / Group sheet | `/groups/new`, sheet on group details | Groups (+), group header | Name, type, currency (locked after first expense), cover, members, invite link (share · reset). Owner also sees "Remove member" and "Delete group". |
| 6 | Group details | `/groups/[id]` | Groups | Header, group balance card (you owe / you're owed in this group), member balances preview, recent expenses, add expense. |
| 7 | Balances & debts | `/groups/[id]/balances` | Group details "Balances" | Every member's net balance + outstanding debts ("Lucia owes Sofi $400") with Mark as paid / Settle up buttons, + settlement history for the group. |
| 8 | Settle up / Mark as paid | `/groups/[id]/settle?from=…&to=…` (sheet) | Home outstanding debts, balances, expense details | "Mateo → Sofi", outstanding amount shown, amount (pre-filled with full debt, editable for partial), quick chips (Full · Half), date, note, live "remaining after this: $400", confirm. |
| 8b | Settlement details | `/settlements/[id]` | Activity / history row | From, to, amount, date, note, recorded by, "Cancel settlement" (recorder only). Not editable. |
| 9 | Activity | `/activity` (History / Insights) | Tab | §3.10, §3.11 |
| 10 | Profile & settings | `/profile` | Tab | Name, avatar, number format/locale, default currency, change password, log out, delete account, install-app hint. |

### 4.3 Key user flows
1. **First run (Sofi):** sign up → empty home ("Create your first group") → create "Couple", currency ARS → copy invite link → send to boyfriend → add first expense.
2. **Joining (Mateo):** taps link → sign up → "Join Couple?" → lands in the group.
3. **Add expense (common path):** FAB → amount → description → (payer defaults to me, participants default to everyone, split defaults to equal) → category → Save. Four taps + typing.
4. **Mark as paid (full):** Home → Outstanding debts → "Mateo owes you $1,000 · Mark as paid" → confirm → "All settled up"; the settlement appears in the history as its own record; the expense is unchanged.
5. **Partial payment:** same, but change the amount to $600 → "Mateo still owes you $400".
6. **Fixing a mistake:** Expense details → Edit → change the amount → Save → balances update everywhere.
7. **Removing a mistake:** Expense details → Delete → confirm → expense disappears, balances update.

### 4.4 Required states for every screen
Loading (skeletons, not spinners), empty (helpful message + primary action), error (retry), offline (read-only banner).

---

## 5. Non-functional requirements
- **Correctness:** integer money everywhere; DB-level invariant checks; automated tests for split/balance logic and for security rules.
- **Security & privacy:** Supabase Row Level Security on every table; no data visible outside your groups; invite tokens stored hashed; no third-party analytics in v1.
- **Performance:** first load < 2s on 4G; interactions feel instant (optimistic UI where safe).
- **Accessibility:** WCAG 2.2 AA contrast, 44×44px touch targets, keyboard and screen-reader friendly forms, respects reduced motion.
- **Responsive:** 360px → desktop. Designed mobile-first.
- **Installable (PWA):** manifest, icons, splash colour, standalone display. Offline = read-only cached shell in v1.
- **Cost:** runs on free tiers (Vercel Hobby, Supabase Free) for personal use.

---

## 6. Edge cases (product level)
Technical handling of each is in DATA_MODEL.md §8.

| Case | Behaviour |
|---|---|
| $10.00 split 3 ways | $3.34 / $3.33 / $3.33 — the payer absorbs the extra cent if participating. Total always exact. |
| Payer isn't a participant | Allowed. Payer's share is 0, others owe them the full amount. |
| Only participant is the payer | Allowed but warned ("This doesn't affect anyone's balance"). |
| Custom amounts don't add up | Save disabled; shows "$X left" or "$X over". |
| Percentages = 99.99% | Save disabled; shows the gap. |
| Participant with 0 in custom split | Removed from participants on save. |
| Member wants to leave with a balance | Blocked with explanation and "Settle up" shortcut. |
| Removing a member who has history | They stay in history as "(left)"; can't be selected for new expenses. |
| Changing group currency after expenses exist | Blocked. |
| Expense entered with a wrong amount | Creator edits it; the new value overwrites the old one. |
| Editing/deleting an expense after part of the debt was already settled | Allowed. Settlements stay unchanged; balances recompute and may flip (e.g. "Sofi owes Mateo $200"). The confirmation shows the resulting balances first. |
| Someone else (even the group owner) tries to edit/delete my expense | Not possible: no buttons, and the database refuses. |
| Creator has left the group or deleted their account | Their expenses become read-only for everyone (no one else may edit them). |
| Expense involves a member who has left the group | Can't be edited or deleted (it would change the balance of someone who already left settled). Shown with a short explanation. |
| Editing while the same expense is open on another device | The second save is refused with "This expense changed on another device — reload". Purely technical; nothing is shown in history. |
| Deleted by mistake | No undo in v1; the creator re-adds it. Confirmation dialog makes this rare. |
| Double-tap on Save / Mark as paid / flaky network | Only one record is created (idempotent create). |
| Partial settlement | Debt reduces by that amount; repeatable until zero. |
| Settlement larger than the outstanding debt | Blocked: "Mateo only owes you $400". |
| Two people record the same repayment | Second one is blocked if it exceeds the remaining debt; otherwise the feed shows both with who recorded them, and either recorder can cancel theirs. |
| Settlement recorded by mistake | Recorder cancels it; debt goes back up; history keeps it struck through. |
| Cancelling a settlement with someone who has left | Not possible (it would reopen a debt for someone no longer in the group). |
| Owner leaves | Ownership passes to the longest-standing member automatically. |
| Invite link shared publicly | 7-day expiry; "Reset link"; owner can remove unknown members. |
| Placeholder claimed by wrong person | Joining user must confirm "This is me" first; if it still happens, they leave and rejoin (rare in a private group). |
| User deletes account | Becomes "Former member"; balances unaffected. |
| Groups in different currencies | Dashboard shows one total per currency, never adds them together. |
| Decimal separator ambiguity ("1.260") | Input follows the user's chosen number format; preview shows the parsed value before saving. |
| Future-dated expense | Allowed, soft warning. |
| Very large amount / typo | Hard max + "Are you sure?" above a high threshold relative to group history. |

---

## 7. Success criteria for v1
- Sofi, her boyfriend and friends use it for one full month instead of Splitwise.
- Zero balance discrepancies (the invariant check never fails).
- Adding an expense on a phone takes < 10 seconds in the common case.
- No user can read another group's data (verified by automated RLS tests).

## 8. Future ideas (post-v1)
Optional edit history / trash with undo · editing settlements · letting group owners edit others' expenses · multiple payers per expense · per-expense "paid back" status · shares split ("2 : 1") · recurring expenses · receipt photos · multi-currency with exchange rates · push notifications & reminders · CSV export · realtime live updates · comments on expenses · offline expense creation · dark mode.

## 9. Decisions
All v1 decisions are recorded in **IMPLEMENTATION_PLAN.md §2** (decision log + simplicity pass).
