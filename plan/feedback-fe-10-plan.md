# Frontend Plan Addendum 10: Shared wallets with percentage splits, investment accounts (F11, F12)

Nov 28, 2026 · @jo

This addendum extends `docs/frontend-plan.md` and follows `plan/feedback-fe-9-plan.md`. It does not replace either. The backend plan is authoritative for all API contracts; the backend counterpart is `../hzzt/plan/feedback-be-4-plan.md` (Phases P18, P20). Both frontend phases below are **blocked on their backend phase** — build nothing against assumed shapes; wait for the real OpenAPI spec and run `pnpm sync:api && pnpm gen:api`.

## 0. Why these two phases

Two requests this round:

1. **A wallet shared with another person at a percentage**, with every transaction split between them by that percentage. New on both sides — backend Phase P20.
2. **A shared investment broker/exchange.** This was already planned and deliberately deferred: `plan/plan.md` line 54 says *"P18 (investment accounts) is Backlog, so F7 leaves a seam for it rather than building it"*, and F7-T10 (built) left the investment list's grouping typed but unused for exactly this reason (risk RF-04). This addendum is that seam being filled in — backend Phase P18.

Both reuse the **sharing UI already built in F7** for investments (`src/features/investments/SharingScreen.tsx`, `InvitationsScreen.tsx`, the participant editor with a live percentage total, email/name-only participant rows, `shares.ts`). The plan below is "wire the same screens to a second entity", not a new UI pattern.

## 1. Phase F12: Shared wallets with percentage splits

**Depends on:** F4 (wallets), F5 (transactions), backend P20. **Size:** Medium.

### 1.1 What's reused vs new

Reused as-is from F7's investment sharing:
- The participant editor component (full-replacement list, live % total that blocks submit until exactly 100.00%, email vs name-only rows) — generalise it to take `entityLabel` and the participants query/mutation as props instead of being investment-specific, if it isn't already.
- The invitation inbox pattern (`InvitationsScreen.tsx`) — extend it to list both investment and wallet invitations (or add a second inbox screen reusing the same list component), matching the two new `/me/shared-wallet-invitations` endpoints.
- `shares.ts` percentage math (display/parsing of `sharePct`, the running-total check) — same helper, no wallet-specific version needed.

New:
- A "Share this wallet" entry point from `WalletDetailScreen.tsx` / `EditWalletScreen.tsx`, opening the participant editor against the wallet endpoints instead of investment endpoints.
- Per-transaction split display: when a transaction's wallet `is_shared`, `TransactionRow`/transaction detail shows the `splits[]` the backend returns (e.g. "You: ₹700 · Alex: ₹300") instead of just the one amount. This only renders when the API returns `splits`; no client-side math (the plan rule in `plan.md` §"Only `shared/money` parses or formats money" still holds — the split amounts come from the server, already split, the client only formats them).
- `WalletsScreen.tsx` list and `WalletDetailScreen.tsx` show a share badge and "my share" balance alongside the total, for a `SHARED_IN` wallet — same visual treatment F7 already has for `ownership: SHARED_IN` investments (read-only, share badge, masked other-participant emails).
- Net worth / dashboard cards that total wallet balances must use the **my-share** figure for a shared wallet, not the full balance, consistent with how F8/F9 already total shared investments by my-share.

### 1.2 Tasks

| ID | Task | Technical approach | Pri | Size |
|---|---|---|---|---|
| F12-T01 | Generated types | `pnpm sync:api && pnpm gen:api` once P20 ships; no manual typing of the new shapes | Critical | S |
| F12-T02 | Share editor on a wallet | Generalise or duplicate F7's participant editor; owner-only entry point on wallet detail/edit | Critical | M |
| F12-T03 | Invitation inbox, shared wallets | Extend/duplicate `InvitationsScreen.tsx`; accept (choose a space), decline | High | M |
| F12-T04 | Shared-in wallet display | Read-only badge + my-share balance on `WalletsScreen` and `WalletDetailScreen`; no edit affordance anywhere, same rule F7 already enforces for `SHARED_IN` investments | High | M |
| F12-T05 | Transaction split display | Render `splits[]` on a shared wallet's transaction rows/detail when present; falls back to the plain amount when `splits` is absent (unshared wallet) | High | M |
| F12-T06 | Net worth / dashboard | Use my-share balance for a shared wallet everywhere a wallet balance is totaled (Home, Assets, Dashboard), matching the existing shared-investment treatment | Critical | M |
| F12-T07 | Tests | Unit: split rendering, my-share totals. E2E (real Chromium, not jsdom, per the addendum-8/9 layout rule for anything visual): share a wallet 70/30, accept from a second test user/space, confirm both sides' transaction list and net worth; non-member gets 404; a participant sees no edit affordance | Critical | L |

### 1.3 Open question for the user, not just the backend

The UI choice that follows directly from backend decision P20 §1.3 (confirm there too): a participant **cannot** add their own transactions to a shared wallet from their own space — they only see a read-only, my-share view. If that's not what "shared wallet" means to the user (e.g. they picture both people spending from one card/account), say so now — it changes both plans before either is built.

---

## 2. Phase F11: Investment accounts (securities & exchanges)

**Depends on:** F7 (investments), backend P18. **Size:** Medium, same shape as F12.

### 2.1 What's reused vs new

Reused as-is:
- F7's sharing UI (participant editor, invitation inbox, `shares.ts`) — keyed by `accountId` instead of `investmentId`.
- F7-T10's grouping seam (already typed, unused) — this phase is what turns it on.

New:
- Account list/detail screens: create a `SECURITIES` or `EXCHANGE` account, see its combined value/cost/P&L, assign an investment to it (`accountId` on create/edit), an `accountId=none` filter for ungrouped items.
- Archive vs delete affordance (delete only when empty, archive otherwise — surface the 409 `ACCOUNT_NOT_EMPTY` as "archive instead" in the UI, don't just show a raw error).
- A kind-mismatch 422 (`ACCOUNT_KIND_MISMATCH`) surfaces as a clear inline message on the investment form when the chosen account doesn't accept that asset type.
- Investment list grouping by account (the F7-T10 seam): group headers, combined totals per group, same visual language as the existing per-category totals in `grouping.go`'s frontend counterpart.
- Shared account badge/read-only view for a participant — identical treatment to F12-T04, just for an account instead of a wallet.

### 2.2 Tasks

| ID | Task | Technical approach | Pri | Size |
|---|---|---|---|---|
| F11-T01 | Generated types | `pnpm sync:api && pnpm gen:api` once P18 ships | Critical | S |
| F11-T02 | Account CRUD screens | Create/list/detail/archive/delete, kind selector (`SECURITIES`/`EXCHANGE`) | Critical | M |
| F11-T03 | Assign investments to an account | `accountId` field on the existing create/edit investment form; surface `ACCOUNT_KIND_MISMATCH` and `INVESTMENT_HAS_PARTICIPANTS` inline | Critical | M |
| F11-T04 | Grouped investment list | Turn on F7-T10's seam: group by account, combined value/cost/P&L per group | Critical | M |
| F11-T05 | Account-level sharing | Reuse F7's participant editor + invitation inbox, keyed by account | High | L |
| F11-T06 | Shared-in account display | Read-only, share badge, no edit affordance, same rule as F7/F12 | High | M |
| F11-T07 | Tests | Unit: grouping totals. E2E: create account, move investments in/out, archive vs delete, share 50/50 and confirm a participant's net worth includes every holding including one added after they accepted | Critical | M |

**Note for RF-04** (`plan/plan.md` line 625): this phase is the resolution of that risk, not a new one — confirm the F7 investment list still renders correctly for an investment with no `accountId` (the common case, since existing investments stay ungrouped until assigned per P18's open decision 5).

---

## 3. Sequencing

Both phases are independent of each other (different entities, same reused pattern) and can be built in either order once their backend phase ships. Backend P18 is slightly ahead (already fully specified before this round); P20 needs the backend decisions in `feedback-be-4-plan.md` §1.6 confirmed first. Neither blocks F10 (PWA/hardening, status Review) — that phase's remaining work (Lighthouse, Android install, seeded-backend full flow) is unrelated.
