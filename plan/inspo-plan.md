# Inspo redesign plan: one soft, monochrome look across the whole app

Reference: `plan/inspo.jpeg` (a "Reports" screen from a studio-management app). This plan says how to bring HZZT's navbar, surfaces, components and charts to that look, and keep them consistent. `plan/product.md` is not edited; section 1 lists where the inspo disagrees with it and needs a decision first.

## What the inspo actually shows

| Area | Observation |
| --- | --- |
| Canvas | Warm light grey page. Cards are white, borderless, very large radius (about 24px), with a barely-there shadow |
| Top nav | One floating white pill, centred. Icon + label per tab. The active tab is a solid black pill with white text. A small count badge sits on a tab (Tasks 3) |
| Right cluster | Search pill with a keyboard hint (⌘K), round theme toggle, round bell with a count badge, round avatar with initials, and a black pill primary action (+ New) |
| Page header | Big visible title (Reports), one muted subtitle line, one outline pill action on the far right (Export CSV) |
| Filter row | Small text tabs where the active one is a white pill (Hours logged, Billable share...), plus a compact range switch on the right (6 weeks / 12 weeks) |
| Stat row | Four equal cards. The first is the hero: inverted (black, white text) with a small delta chip. The rest are soft white: tiny label, large figure, one muted caption |
| Charts | Cards with a title and a muted subtitle. Greys only: solid dark line over a soft area fill, a dashed secondary line, faint gridlines, bars in mid-grey with the latest bar black. The inspected bar's tooltip is a dark pill |
| Feedback | Dark pill toast, bottom centre: check icon, message, an "Undo" action |
| Overall | Monochrome. Colour is almost absent. Hierarchy comes from size, weight, the single inverted element per row, and whitespace |

## 1. Decisions needed before any code (recommended answer first)

| # | Conflict / choice | Recommendation |
| --- | --- | --- |
| D1 | product.md section 4.1 says pages show no visible title (D-F52). The inspo shows a big title + subtitle | Allow a visible title on top-level screens (Home, History, Wallets, Assets, Investments, Recurring, Settings). Keep the `h1` (one per page). Detail screens keep a back link and a small title. Amend product.md section 4.1 after approval |
| D2 | Nav: the inspo is a top pill bar. Today desktop is a left sidebar and phone is a bottom floating pill | Desktop and tablet (>= 1024px): top pill nav as in the inspo. Phone: keep the bottom floating pill (thumb reach is a product priority), restyled to the same black-active-pill language. One component, two placements |
| D3 | Default theme. Product says true dark first. The inspo is light | Keep both themes first-class and follow the system. The inspo look is the light theme; build a matching dark theme (not a plain inversion). Light is what you screenshot and review first |
| D4 | Monochrome charts vs product.md "colour carries meaning" | Time-series and totals: monochrome like the inspo. Category breakdowns (pie, donut) keep hues, because grey segments cannot be told apart. Money in/out keeps green/red with a sign |
| D5 | The inspo has search (⌘K), a bell with a count, and an avatar menu | Search: a pill that opens History with the search field focused (no new palette, no new dependency). Bell: shows the existing "due" count and links to Recurring. Avatar: links to Settings/Profile. Do not invent a notification centre |
| D6 | "No confetti" and calm tone in product.md | The inspo toast and hero card fit this. No new decoration beyond what is listed here |

If D1 or D2 is rejected, only sections 3 and 5 change; the rest stands.

## 2. Tokens first (`src/styles/tokens.css`, `globals.css`)

Everything below is a token change, so screens follow without per-screen edits.

- **Surfaces (light):** `--bg` warm grey (about `#ecece8`), `--surface-1` white (cards), `--surface-2` slightly grey for inset fields, `--surface-3` for hover and the inactive pill. Remove the card border: `--border` becomes a hairline used only for dividers and inputs.
- **Surfaces (dark):** `--bg` near-black, cards one step lighter (about `#161616`), not pure black cards on pure black. Same roles, same names.
- **Hero inverted surface:** new `--hero-bg` / `--hero-label` (black on light, white on dark). One per row at most.
- **Radius:** raise `--r-lg` to 24px and `--r-xl` to 32px; cards use `rounded-xl`-class radius, controls stay pills.
- **Shadow:** one soft card shadow (`0 1px 2px` + a wide 20px blur at about 4% black). Sheets and toasts keep the stronger one.
- **Chart tokens:** `--chart-ink` (line, latest bar), `--chart-mute` (bars, dashed line), `--chart-fill` (area), `--chart-grid`. The 12-hue ramp stays for category charts.
- **Type:** Inter stays. Add a display size for page titles (about 40px, tight tracking, medium weight) and keep the scale small. Tabular figures stay on every amount.
- **Contrast:** extend `tokens.contrast.test.ts` to the new pairs, including white-on-black hero, muted label on the grey canvas, and chart-mute on a white card (3:1 for graphics, 4.5:1 for text).

## 3. App shell and navigation

Files: `shared/ui/AppShell.tsx`, `NavIndicator.tsx`, `PageHeader.tsx`, `Page.tsx`, `layout.tsx`, the space switcher in `features/spaces/`.

1. **`TopNav` (>= 1024px):** floating white pill, centred, sticky. Items: Home, History, Wallets, Assets, Investments (if it has a route today), Recurring with the due badge. Active item = black pill with white text, driven by the existing `NavIndicator` (same slide, new colours). Delete the sidebar layout and its `ml-16 xl:ml-60` offsets.
2. **Right cluster:** search pill (opens History with focus), theme toggle (uses the existing theme setting), bell (due count, links to Recurring), avatar (to profile), black `+ Add` pill (the existing add-transaction action). The space switcher moves to the left of the nav as the brand block (name + current space, like "Talmo / Holden & Moor").
3. **Phone:** keep the bottom floating pill and the central add button. Restyle: white pill, black active indicator with white label, same radius and shadow as the desktop pill. The top header stays minimal (space switcher, reveal toggle, avatar).
4. **`PageHeader`:** gains `subtitle` and a visible `h1`. Layout: title + subtitle on the left, one outline pill action on the right. `backToSettings` stays for detail screens. Update the 24 screens that use it, and stop screens that render their own `sr-only` h1 (for example `HomeScreen`) from doing so.
5. **Filter row pattern:** a new `TabFilter` (text tabs, active = white pill) for the "what am I looking at" choice, and the existing period picker restyled as the compact range switch on the right.

## 4. Components (restyle in place, keep APIs)

Rule: change the shared primitive once, never patch a screen. Anything that looks like a card must go through `Card`.

| Component | Change |
| --- | --- |
| `Card` / `cardClass` | White, no border, `rounded-xl`, soft shadow, p-5/p-6. Keep the `interactive` lift |
| `StatCard` | Add `variant="hero"` (inverted) and a `delta` slot (small chip with sign + arrow, never colour only). Tiny label, large figure, muted caption |
| `Button` | Primary = black pill (accent), secondary = outline pill on the canvas (the "Export CSV" look), ghost, destructive. Keep `min-h-12` and the press scale. Add an optional leading icon slot |
| `Chip`, `CategoryChip`, `SegmentedControl` | One pill family: inactive = transparent or soft grey, active = white with a subtle shadow (filters) or black (nav). Keep 48px targets |
| `Input`, `Field`, `Select`, `MoneyInput` | Soft grey inset field on white cards, no heavy border, focus ring unchanged |
| `SheetShell`, `ConfirmDialog` | White sheet, large top radius, same header pattern |
| `Toast` / `ToastList` | Dark pill, bottom centre, leading check icon, optional `action` (`{ label, onClick }`) for Undo. Extend `show(message, tone, action?)`. Use Undo only where an undo really exists in the API; do not fake it |
| `EmptyState`, `Skeleton` | Same card surface, soft skeletons in the new greys |
| `WalletCard` / card skins | Unchanged (user-chosen artwork) |
| Badges | One count badge component (tab, bell, due), black on light, white on dark |

## 5. Charts (`shared/charts/`)

- `LineChart`: solid ink line, soft area fill, optional dashed second series, faint gridlines, 12px muted axis labels, last point marked.
- `BarChart`: mute-grey bars, the latest or inspected bar in ink, dark pill tooltip. Money in/out bars keep green and red.
- `PieChart` / `DonutChart`: keep the hue ramp, restyle legend and centre text to the new type scale.
- Keep everything already built: keyboard inspect, no colour-only meaning, draw-once motion, reduced-motion handling.
- Card chrome: title + muted subtitle (for example "Net worth" / "Hover a point to read it"), as in the inspo.

## 6. Rollout order (each step ships green: lint, typecheck, unit tests, build)

1. Tokens and contrast test (section 2). The whole app shifts at once; fix breakages.
2. `Card`, `StatCard`, `Button`, chips, inputs, sheets (section 4).
3. `AppShell` and nav, `PageHeader`, filter row (section 3).
4. Charts and the toast (sections 5 and 4).
5. Screens, one area per batch: Home (hero net-worth card plus stat row, the closest match to the inspo), History, Wallets, Assets, Investments, Recurring, Settings and Spaces, Auth.
6. Delete dead styles (sidebar classes, old border-heavy card variants) and update `Gallery.tsx` so it shows every restyled primitive in both themes.
7. Update product.md sections 4.1 and 4.2 to match what shipped, once you approve.

## 7. Consistency guardrails

- Only tokens: no new hex in components (the card skins and category colours are the stated exceptions).
- Only `Card` for surfaces, only `Button`/`Chip` for pills, only `PageHeader` for titles.
- One hero (inverted) element per row, one primary black action per screen.
- Spacing from the existing scale; radius from the token scale only.
- Add a short lint check (a test that greps for `border border-border bg-surface-1` outside `Card`) so the old card recipe cannot creep back.

## 8. Verification

- Unit tests and axe on every restyled screen; fix tests that assert old class names or the `sr-only` title.
- Contrast test covers both themes.
- `pnpm size` stays inside the JS budget (the top nav and toast change must not add a dependency).
- Visual check at 375, 768 and 1280px in light and dark, against `inspo.jpeg`.
- e2e screenshot baselines will all change. They are not run or updated until you say so.

## 9. Risks

- **Whole-app blast radius:** tokens change every screen at once, so step 1 needs a full visual pass before moving on.
- **Hero card on dark:** an inverted card on a dark canvas is white-on-black-on-black; it needs its own design check.
- **Top nav width:** six items plus the right cluster is tight at 1024px; the label collapses to icon-only below about 1100px.
- **Undo:** only worth showing where a real undo exists.
- **Pre-existing failures:** about 31 FE tests already fail in the WIP areas, so compare against that baseline, not zero.
