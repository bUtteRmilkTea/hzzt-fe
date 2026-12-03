# HZZT: Product and Frontend Principles

This document says what we are building, who it is for, what we aim for, and what the frontend puts first. When a design or code decision is unclear, come back here. The implementation plan is `plan.md`; this file is the reason behind it.

## 1. What we are making

HZZT is a personal and shared asset-management app. It answers one question calmly: **"What do I have, where is it, and is it going the right way?"**

One app holds the whole picture:

| Area | What it covers |
| --- | --- |
| Wallets | Bank, e-wallet and cash balances, in any currency |
| Money in and out | Income, expenses, transfers, categories, history and a calendar |
| Planned money | Recurring salary and bills. They are planned once and confirmed when due, never posted behind your back |
| Investments | Crypto, Indonesian stocks, US stocks, global ETFs and mutual funds, with automatic or hand-typed prices, trade history and profit and loss |
| Other assets and debts | Property, vehicles and anything you value by hand |
| Goals | Savings targets funded by earmarking wallet balances |
| Net worth | All of the above, converted into one base currency, with history |
| Spaces and sharing | A Space is a household or a business. Wallets, investment accounts and investments can be shared with other people |

It is a web app used mostly on a phone, installable as a PWA, and just as good on a desktop. It is built for people in Indonesia who hold money in rupiah and dollars across banks, e-wallets, brokers and exchanges.

## 2. What we aim for

1. **One honest number.** Net worth and every balance must be right, in the right currency, with their source visible (market price, typed price, stale or fresh). Trust is the product. A pretty app with a wrong number has failed.
2. **Calm, not noisy.** Money apps tend to shout with red and green, alerts and streaks. We show the state of your money quietly and let you decide what matters.
3. **You stay in control.** The app records what you confirm. Recurring plans wait for you. Prices you type beat prices we fetch. Nothing moves money on its own.
4. **Fast enough to forget.** Adding a transaction should take seconds, on a phone, with one thumb. Speed is a feature: a measured JS budget is enforced in CI.
5. **Works for two or more people.** Sharing is built in from the start: a household can see the same wallets and investments with clear permissions, without sharing a login.

### What we are not

- Not a bank, a broker or a payment app. We record and display; we do not hold or move real money.
- Not a trading terminal. Prices are end-of-day or delayed, and that is stated plainly in the UI.
- Not a social or gamified product. No leaderboards, no confetti for logging a coffee.

## 3. Who it is for

People with real but ordinary financial lives: a salary, a few wallets, some stocks or crypto, a savings goal, and often a partner or family sharing the same money. They are comfortable with apps, do not want a spreadsheet, and want to open the app, understand their position in five seconds, and close it.

## 4. Design direction: clean, modern, minimalist, Apple-like

The UI should feel like it came from the same family as iOS: quiet surfaces, generous space, one typeface, motion that explains instead of decorates.

### 4.1 Principles

| Principle | In practice |
| --- | --- |
| **Content first** | The number or the list is the hero. Chrome stays out of its way. Pages have no visible title (screen readers still get one), because the navigation already says where you are |
| **Restraint** | Neutral surfaces, one accent, almost no borders-as-decoration. Colour carries meaning (money in, money out, warning), never mood |
| **Hierarchy through type and space** | One self-hosted typeface (Inter), a small type scale, light-to-medium weights. Size, weight and spacing do the work that boxes and lines do elsewhere |
| **Depth, softly** | Layered surfaces and a few translucent bars. Shadows are soft and used only to show something floats (sheets, toasts) |
| **Physical motion** | Springs and strong ease-out curves. Things respond to touch instantly (press feedback), move from where they came from, and can be interrupted |
| **One way to do each thing** | One button set, one sheet pattern (bottom sheet on phone, side drawer on desktop), one empty-state pattern, one way to show money |

### 4.2 Look and feel

- **Themes:** true dark (black background) and light, following the system, switchable by the user. Both are first-class and checked for contrast (4.5:1 for text).
- **Accent:** a single accent that inverts with the theme (white on dark, black on light). Bright colour is saved for state: positive, negative, warning.
- **Shape:** large rounded corners, pill buttons and chips, cards with a subtle surface step instead of heavy outlines.
- **Typography:** Inter, tabular figures for every amount so columns line up and values do not jitter when they change.
- **Icons:** one outline icon set (Lucide), used sparingly. Emoji are the user's own labels for wallets, goals and categories, not our decoration.
- **Density:** comfortable, with 48px minimum touch targets. Tables and long lists stay readable; we do not cram.

### 4.3 Motion rules

Motion exists to give feedback, keep spatial continuity and soften change. It is never there just to look busy.

- Press feedback on everything tappable (a small scale-down), under 160ms.
- UI transitions stay under about 300ms; sheets and drawers up to about 500ms. Exits are faster than entrances.
- Use one shared strong ease-out curve (`--ease-out`) for entering and responding; the drawer curve for sheets.
- Never animate keyboard-driven or high-frequency actions. Never scale in from nothing: start near full size with opacity.
- Lists may stagger in briefly (about 35ms steps, first six rows only). Never block interaction while they play.
- Respect `prefers-reduced-motion`, with a user setting to always play.
- Animate only `transform` and `opacity` where possible, so motion stays smooth while the page loads.

### 4.4 Money is displayed with care

- Money is always rendered by the one `Amount` component, from API strings, never floats. Amounts can be hidden (blur or mask), and when hidden the value is not in the page at all.
- Sign and meaning are never colour-only: a sign or label always accompanies green and red.
- When a figure is not live (typed price, stale price, price from yesterday), the UI says so next to it.
- Changing numbers count to their new value once, calmly. Charts draw in once.

## 5. What the frontend prioritizes

In order. When two conflict, the higher one wins.

1. **Correctness and trust.** Right numbers, right currency, honest labels. No frontend business logic that could drift from the server; the backend owns the rules and the frontend shows them.
2. **Phone-first speed.** Fast first load, instant taps, no layout shift, a calculator-style amount keypad for quick entry, and works well on a mid-range phone and a poor connection.
3. **Clarity.** Every screen has one job and one primary action. Empty, loading and error states are designed, not afterthoughts, and always say what to do next.
4. **Privacy by default.** Hide amounts, an app lock with a PIN, access tokens kept in memory only, and no money values in logs or error reports.
5. **Accessibility.** Keyboard and screen-reader usable, 48px targets, contrast checked in both themes, no information carried by colour alone, reduced motion respected. Automated axe checks run in tests.
6. **Consistency.** Shared primitives (`Button`, `Card`, `Field`, `SheetShell`, `Amount`, `EmptyState`) used everywhere. New screens are built from them; new one-off styles need a reason.
7. **Polish.** The unseen details: press states, origin-aware popovers, interruptible transitions, smooth sheets. Done last, but never skipped.
8. **Lightness.** A JS budget enforced in CI, lazy-loaded heavy parts (charts, motion), no state library beyond server cache, URL, context and local state.

## 6. How a new screen should feel

A quick checklist for any new feature or change:

- [ ] Does it have one clear purpose and one primary action?
- [ ] Is the key number or list the first thing you see?
- [ ] Built from shared components, with spacing from the scale, in both themes?
- [ ] Loading, empty, error and "nothing due" states all designed and written in plain words?
- [ ] Reachable and usable by thumb on a phone, and by keyboard on a desktop?
- [ ] Any non-live or hand-typed number labelled as such?
- [ ] Money moves only after the user confirms?
- [ ] Motion has a purpose, is short, and is off under reduced motion?
- [ ] Amounts hide correctly, and nothing sensitive reaches logs?
- [ ] Tests cover the behaviour, and axe finds no violations?

## 7. Stack and constraints, in one paragraph

React 19, TypeScript and Vite, TanStack Router and Query, Tailwind v4, Radix primitives, Vaul for sheets, Motion for animation, Inter as the one typeface. No global store. One responsive build, installable as a PWA, no native app. English only for now. The Go API is the authority on all data and rules; the frontend never invents a field or a business rule.

## 8. Where we are heading

Near term: finish sharing for wallets and investment accounts, keep prices fresh (crypto, US and Indonesian stocks, with manual override), planned recurring money, and a Home that surfaces what needs attention (due payments, stale prices) without becoming noisy.

Later, only if they keep the app calm and trustworthy: richer per-investment charts, offline writes, more currencies and localisation, and import from bank statements.
