# Quetro — Design System

Source of truth: `references/quetro-moodboard.png`.
This document translates the moodboard into reusable tokens and components. The moodboard's
financial figures and copy are sample content only — they are **not** product data or specs.

---

## 1. Moodboard analysis

### What defines the look
| Observation | What we keep |
|---|---|
| Warm **ivory/oat** page background, slightly lighter **off-white cards** on top | Two-level warm neutral surfaces; no pure white pages, no grey-blue. |
| **Orange** used sparingly: primary button, active tab, the "Food" chip, a hairline under the name "Sofi", the text cursor in the amount input | Orange = "action / you are here". Never decorative fill for big areas. |
| **Burnt red** appears only in the palette strip | Secondary accent: "you owe" emphasis, destructive actions, chart series. |
| **Charcoal** (near-black, warm) text; dark pill for selected segmented control ("Equal") | Text colour and "selected" state for neutral controls. |
| **Large, light-weight numbers** ("$12.680⁴²", "$1.260") with superscript cents | Hero amounts are big, regular/medium weight, tabular, with small raised decimals. |
| **Soft peach glow** in the corner of balance cards, a large orange sunset arc at the bottom of the Groups screen | Gradients only as soft, low-contrast *atmosphere* — max one per screen. |
| Rounded everything: cards ~24px, inputs ~16px, buttons fully pill-shaped, circular icon buttons | Radius scale in §4. |
| Circular neutral icon "wells" for categories in lists | List row pattern (§6). |
| Thin, consistent outline icons; minimal bottom tab bar with labels | Lucide icons at 1.75px stroke. |
| Photographic group covers (landscape, interior) | Group covers: v1 uses curated colour+icon covers; photo covers later. |
| Duck silhouette as a small, flat, charcoal mark next to the wordmark | Brand mark: flat silhouette, never a cartoon, never with a face/expression. |
| Generous whitespace, few dividers (hairlines between list items) | Spacing scale in §5, hairline dividers at low opacity. |
| Green dot / green text for "you are owed", orange dot / text for "you owe" | Semantic money colours (§2.3). |

### What we intentionally don't copy
- Sample data, names and photos.
- Typos/inconsistencies in the mockup (e.g. "Group balenoo").
- The large duck photograph — it belongs in marketing/onboarding only, not inside the app UI.
- Shadows heavier than what's visible (the moodboard is almost shadow-free).

---

## 2. Colour

### 2.1 Brand palette (sampled from the moodboard)
| Token | Hex | Sample source |
|---|---|---|
| `orange-500` (brand orange) | `#E15611` | palette swatch 1 |
| `ember-700` (burnt red) | `#9B3214` | palette swatch 2 |
| `charcoal-900` | `#25231D` | palette swatch 3 |
| `sand-300` (warm beige) | `#DEBC9C` | palette swatch 4 |
| `linen-100` (neutral light) | `#ECE4DB` | palette swatch 5 |
| `ivory-50` (page bg) | `#F3EBE2` | screen background |
| `paper` (card) | `#FAF6F1` | card surfaces |

### 2.2 Full scales
```
orange   50 #FDF1E9  100 #FBDCC8  200 #F6B993  300 #F09260  400 #E8733A
         500 #E15611  600 #C9480B  700 #A63B0B  800 #82300D  900 #5E240C
ember    500 #B8451F  600 #A93A17  700 #9B3214  800 #7A2812
sand     100 #F5E9DC  200 #ECD7C1  300 #DEBC9C  400 #C99D76
neutral  0   #FFFFFF  50  #FAF6F1  100 #F3EBE2  150 #ECE4DB  200 #E2D9CE
         300 #CFC5B8  400 #A79E91  500 #8A8377  600 #6F6A60  700 #4C4840
         800 #35322B  900 #25231D  950 #171612
green    50  #EEF3EC  500 #4E7A58  600 #3F6B4A  700 #2F5638
```

### 2.3 Semantic tokens (use these in components — never raw hex)
| Token | Value | Use |
|---|---|---|
| `bg.canvas` | neutral-100 `#F3EBE2` | Page background |
| `bg.surface` | neutral-50 `#FAF6F1` | Cards, sheets, tab bar |
| `bg.sunken` | neutral-150 `#ECE4DB` | Inputs, segmented control track, icon wells |
| `bg.inverse` | neutral-900 | Selected segmented pill, toasts |
| `border.subtle` | `rgba(37,35,29,0.08)` | Hairline dividers, card outlines |
| `border.strong` | `rgba(37,35,29,0.16)` | Secondary button outline, focused-adjacent |
| `text.primary` | neutral-900 | Headlines, amounts, body |
| `text.secondary` | neutral-600 `#6F6A60` | Meta text (dates, member counts) — 4.75:1 on canvas ✓ |
| `text.tertiary` | neutral-500 | Placeholders, disabled only (not for content) |
| `text.onAccent` | `#FFFFFF` | Text on primary buttons |
| `accent.brand` | orange-500 `#E15611` | Icons, active tab, chip fill, focus ring, decorative accents |
| `accent.action` | orange-600 `#C9480B` | **Primary button fill** (white text 4.76:1 ✓) |
| `accent.actionHover` | orange-700 | Hover/pressed |
| `money.owe` | orange-700 `#A63B0B` | "You owe / owes $480" text (≥5:1 ✓) |
| `money.oweDot` | orange-500 | Dot indicator |
| `money.owed` | green-600 `#3F6B4A` | "You are owed / is owed $240" (5.8:1 ✓) |
| `money.settled` | neutral-600 | "Settled up / owes $0" |
| `danger` | ember-700 `#9B3214` | Destructive actions, errors (6.5:1 ✓) |
| `focus.ring` | orange-500 @ 2px + 2px offset | Keyboard focus |

> **Accessibility note (decision D10):** the exact moodboard orange `#E15611` with white text only
> reaches 3.8:1 contrast, below the 4.5:1 AA minimum for normal text. Proposal: keep `#E15611` as the
> brand colour for icons, chips and accents, and fill primary buttons with the one-step-deeper
> `#C9480B` (visually almost identical, 4.76:1). Same for orange *text*, which uses `#A63B0B`.

### 2.4 Gradients (the only allowed ones)
- `glow.card`: radial gradient in a card's top-right corner, `orange-300 → transparent`, opacity ≤ 0.35, radius ≈ 60% of card. Used **only** on the main balance card (Home + Group detail).
- `glow.horizon`: the sunset arc for empty states / onboarding / the bottom of sparse screens. Solid orange-400→orange-600, very large radius, partly off-screen.
Rule: **maximum one gradient element per screen.**

### 2.5 Chart colours
Categorical order (warm, distinguishable, colour-blind-aware via lightness steps):
`#E15611` orange · `#9B3214` ember · `#25231D` charcoal · `#DEBC9C` sand · `#4E7A58` green · `#F09260` light orange · `#8A8377` stone · `#C99D76` caramel · `#A79E91` mist.
Each category has a fixed colour so it's the same in every chart. Always pair colour with a label.

---

## 3. Typography

**Family:** *Plus Jakarta Sans* (as specified on the moodboard), loaded via `next/font/google` (self-hosted at build, no runtime Google request). Fallback: `ui-sans-serif, system-ui`.
Numbers always use `font-variant-numeric: tabular-nums` so amounts align in lists.

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `display-xl` | 48 / 52, tracking −2% | 500 | Amount being typed (Add expense) |
| `display-lg` | 40 / 44, tracking −2% | 500 | Hero balance (Home) |
| `display-md` | 32 / 36, tracking −1.5% | 500 | Group balance |
| `title-lg` | 24 / 30 | 600 | Screen titles ("Groups") |
| `title-md` | 20 / 26 | 600 | Group name in header, greeting name |
| `title-sm` | 17 / 22 | 600 | Section headings ("Recent expenses") |
| `body-lg` | 17 / 24 | 400 | Greeting first line, list titles |
| `body` | 15 / 22 | 400–500 | Default text, inputs, buttons (600) |
| `caption` | 13 / 18 | 400–500 | Meta (date, category, "4 members") |
| `micro` | 11 / 14 | 500 | Tab labels |

**Hero amount pattern** (from moodboard "$12.680⁴²"): currency symbol and integer part in `display-lg`;
decimals at ~45% size, top-aligned (raised), same colour. Decimals hidden for currencies without minor units.
Inputs on iOS must be ≥16px to prevent auto-zoom.

---

## 4. Shape

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 10px | Small chips, tags |
| `radius-md` | 16px | Inputs, selects, category tiles, info boxes |
| `radius-lg` | 24px | Cards, sheets (top corners) |
| `radius-xl` | 32px | Hero balance card (optional) |
| `radius-full` | 9999px | Buttons, segmented control, avatars, icon buttons, FAB |

**Elevation** — the moodboard is nearly flat. Two levels only:
- `shadow-card`: `0 1px 2px rgba(37,35,29,.04), 0 8px 24px rgba(37,35,29,.04)` — cards on canvas.
- `shadow-float`: `0 8px 24px rgba(201,72,11,.25)` — orange FAB only.
Everything else relies on surface colour difference, not shadow.

## 5. Space & layout
- 4px base unit. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Screen horizontal padding: 20px (mobile), 24px (tablet), content max-width 560px for forms, 1120px app shell on desktop.
- Card padding: 20px. List row height: 64px min (icon 44px).
- Vertical rhythm between sections: 32px. Heading → content: 12px.
- Safe areas: respect `env(safe-area-inset-*)` for the tab bar and FAB on installed PWA.
- Touch targets ≥ 44×44px.

## 6. Components

| Component | Spec (from moodboard) |
|---|---|
| **Wordmark** | "quetro." lowercase, heavy weight, charcoal, tight tracking, full stop in charcoal. Set in Plus Jakarta Sans ExtraBold, −4.5% tracking (`components/brand/Wordmark.tsx`); the app icon uses the duck only. |
| **Duck mark** | Flat charcoal silhouette with orange beak. Sizes 20 / 32 / 64. Used in: login, app icon, empty states (small), PWA splash. Never animated as a character. |
| **Button / primary** | Pill, height 52 (lg) / 44 (md), fill `accent.action`, white 600 text, optional leading icon. Full-width at the bottom of forms. |
| **Button / secondary** | Pill, transparent, 1px `border.strong`, charcoal text. |
| **Button / ghost** | Text-only, orange-700 text ("See all →", "Select all"). |
| **Icon button** | 40px circle, `bg.surface` + hairline border, charcoal icon (the "+" and "›" on the moodboard). Variant: orange-filled circle with white chevron (balance card CTA). |
| **FAB "Add expense"** | Orange pill with "+" icon and label, `shadow-float`, floats above the tab bar, centered. |
| **Card** | `bg.surface`, `radius-lg`, `shadow-card`, 20px padding. |
| **Balance card** | Card + `glow.card`; label (body, secondary) → hero amount → divider → two columns "● You owe" / "● You are owed" with dot + caption label + `title-md` amount. |
| **List row** | 44px circular icon well (`bg.sunken`, charcoal icon) · title (body 500) + caption subtitle · right-aligned amount (body 500) + caption date. Hairline dividers inset from the left. |
| **Member balance row** | Avatar 36px · name · right-aligned status text coloured by `money.*` ("owes $480"/"is owed $240"/"settled"). |
| **Debt row** | Avatar 40px · "Mateo owes you" / "You owe Lucia" (body 500) + group name (caption) · amount coloured by `money.*` (`title-sm`) · small pill button: **Mark as paid** (secondary, when you're owed) or **Settle up** (primary, when you owe). Stacked inside a card on Home and Balances. |
| **Settle sheet** | Header "Mateo → Sofi" with two avatars and an arrow · caption "Outstanding $1,000" · amount input (`display-xl`, pre-filled) · chips **Full** / **Half** · info box "Remaining after this: $400" (or "All settled up ✓" in `money.owed`) · date + note fields · primary button "Record payment". Over-limit amounts turn the info box `danger` and disable the button. |
| **Settlement row** | Like the list row but the icon well holds `arrow-left-right` on green-50 with green-700 icon; title "Mateo paid Sofi", caption "Bank transfer · recorded by Sofi"; amount in charcoal (it's a repayment, not spending). |
| **Cancelled settlement** | Settlement row at 50% opacity, amount struck through, caption "Cancelled by Sofi · Dec 20". Never removed from the list. (Expenses have no such state: edits overwrite, deletes remove.) |
| **Expense details actions** | Creator only: top-bar "Edit" (ghost) and, at the bottom of the edit sheet, a full-width text button "Delete expense" in `danger`. Non-creators see no actions — no disabled buttons. |
| **Confirm dialog** | Centered card, `radius-lg`; title, one sentence, balance-effect info box, two pill buttons (secondary "Keep" · destructive `danger` fill "Delete"). |
| **Group card** | Cover tile (88px, `radius-md`) · name (`title-sm`) · "N members" (caption) · your balance (`title-md`, coloured) · chevron. |
| **Avatar** | Circle; photo or initials on sand-200. Selected state (participants): 2px orange ring + small orange check badge bottom-right. Unselected: 60% opacity. "+ Add" is a dashed-outline circle. |
| **Input / Select** | Height 52, `bg.sunken`, no border, `radius-md` (moodboard "Lunch" field uses a pill — use `radius-full` for single-line inputs inside Add expense to match), leading icon, focus ring orange. |
| **Amount input** | Currency symbol + `display-xl` number + orange caret; numeric keyboard (`inputmode="decimal"`). |
| **Segmented control** | Track `bg.sunken`, pill; selected = `bg.inverse` + white text (moodboard "Equal"). Three options: Equal · Custom · Percent. |
| **Category chip/tile** | 64×64 tile, `radius-md`, icon + caption; selected = orange fill + white; unselected = surface + hairline. Horizontally scrollable row. |
| **Info box** | `bg.sunken`, `radius-md`, info icon, caption + value ("Each person will owe $420"). Live split preview. |
| **Tab bar** | `bg.surface`, top hairline, 4 items icon + micro label; active = orange icon + label; home indicator spacing. |
| **Top bar** | Back arrow · centered title (`title-sm`) · trailing action (close / more). Transparent over canvas. |
| **Sheet / dialog** | Mobile: full-height sheet sliding up, top radius 24. Desktop: centered dialog, max-width 480. |
| **Toast** | Charcoal pill, white text ("Settlement recorded · Mateo owes you $400"). |
| **Skeleton** | `bg.sunken` blocks with subtle shimmer (disabled under reduced motion). |
| **Empty state** | Small duck mark or horizon arc, title, one sentence, primary action. |

### Charts
- ~~Donut~~ — replaced by ranked bars (D24).
- **Horizontal bars** (by group, by category): 8px bars in brand orange on a `sunken` track, `radius-full`, ranked largest first, label left, amount and % right.
- **Monthly bars**: vertical rounded bars, current month in orange, past months in sand-400; no gridlines, one baseline; value on tap, plus a "See as a table" view.
- No 3D, no legends far from data, no more than 9 colours.
Implemented as small custom SVG components (decision D11) so they match the art direction exactly.

## 7. Iconography
- **Lucide** icon set, 1.75px stroke, 20px in lists/inputs, 22px in the tab bar, round caps/joins.
- Tab icons: `house`, `users`, `chart-column`, `user`.
- No emoji in UI chrome.

## 8. Motion
- Durations: 150ms (press/hover), 220ms (sheet/dialog), 320ms (number count-up on balances, max).
- Easing: `cubic-bezier(.2,.8,.2,1)`.
- Press feedback: scale 0.98 on buttons/cards.
- Balance changes: short count-up + colour cross-fade after saving an expense.
- All non-essential motion disabled under `prefers-reduced-motion`.

## 9. Voice & copy
- Friendly, short, plain: "You owe Mateo $240", not "Outstanding liability".
- Never blame: "Amounts don't add up yet — $20 left to assign."
- Sentence case everywhere. Lowercase only for the wordmark.
- Money: sign is never shown with a minus; direction is in words + colour ("You owe" / "You are owed").

## 10. Implementation notes
- Tokens live in one place: CSS variables in `app/globals.css` exposed through Tailwind's theme (`bg-canvas`, `text-secondary`, `bg-action`, …). Components never use raw hex.
- Number/currency formatting via `Intl.NumberFormat` with the user's chosen locale; the hero amount component splits integer/decimal parts with `formatToParts`.
- A `/design` route (dev only) renders every component and token for visual review against the moodboard.
- Dark mode: not in v1; tokens are semantic so it can be added later.
