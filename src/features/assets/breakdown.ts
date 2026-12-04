import { rowFigures } from '@/features/investments/InvestmentRow'
import { priceSourceShort } from '@/features/investments/priceSource'
import type { InvestmentView } from '@/features/investments/types'
import {
  type AccountNames,
  groupInvestments,
  parseValuation,
  sums,
  UNASSIGNED_KEY,
  wrapperOf,
} from '@/features/investments/valuation'
import type { WalletDTO } from '@/shared/api/wallets'
import type { PieSlice } from '@/shared/charts'
import { allocatePct } from '@/shared/charts/pct'
import { toDecimal } from '@/shared/money'
import type { BreakdownGroup } from './AssetBreakdownList'

const WALLET_TYPES: Array<{ type: string; title: string }> = [
  { type: 'BANK', title: 'Bank' },
  { type: 'E_WALLET', title: 'E-wallet' },
  { type: 'CASH', title: 'Cash' },
  { type: 'OTHER', title: 'Other' },
]

/** Wallets grouped by type, in their own currency (the total is converted by the server). */
export function cashGroups(wallets: readonly WalletDTO[], spaceId: string): BreakdownGroup[] {
  return WALLET_TYPES.map(({ type, title }) => ({
    key: type,
    title,
    rows: wallets
      .filter((w) => (w.type ?? 'OTHER') === type)
      .map((w) => ({
        key: w.id as string,
        icon: w.icon,
        name: w.name ?? '',
        value: w.balance ?? '0',
        currency: w.currency ?? '',
        link: { to: '/s/$spaceId/wallets/$id', params: { spaceId, id: w.id as string } },
      })),
  }))
}

/** Investments by category, each row with value and unrealised PnL (base currency when a rate exists). */
export function investmentGroups(
  items: readonly InvestmentView[],
  label: (assetType: string) => string,
  spaceId: string,
  accountNames: AccountNames = {},
): BreakdownGroup[] {
  return groupInvestments(items, accountNames).map((g) => ({
    key: g.key,
    title: label(g.assetType),
    ...(g.currency ? { total: { value: g.value, currency: g.currency } } : {}),
    rows: g.items.map((i) => {
      const v = parseValuation(i.valuation)
      const f = v ? rowFigures(v, i.quoteCurrency ?? '') : null
      return {
        key: i.id as string,
        icon: i.icon,
        name: i.name ?? '',
        sub: [i.symbol, v ? priceSourceShort(v) : null].filter(Boolean).join(' · '),
        value: f?.value ?? '0',
        currency: f?.currency ?? i.quoteCurrency ?? '',
        ...(f && v ? { pl: { amount: f.pl, pct: v.unrealizedPlPct } } : {}),
        link: { to: '/s/$spaceId/investments/$id', params: { spaceId, id: i.id as string } },
      }
    }),
  }))
}

const rowOf = (i: InvestmentView, spaceId: string, sub?: string) => {
  const v = parseValuation(i.valuation)
  const f = v ? rowFigures(v, i.quoteCurrency ?? '') : null
  return {
    key: i.id as string,
    icon: i.icon,
    name: i.name ?? '',
    sub:
      sub ?? ([i.symbol, v ? priceSourceShort(v) : null].filter(Boolean).join(' · ') || undefined),
    value: f?.value ?? '0',
    currency: f?.currency ?? i.quoteCurrency ?? '',
    ...(f && v ? { pl: { amount: f.pl, pct: v.unrealizedPlPct } } : {}),
    link: { to: '/s/$spaceId/investments/$id', params: { spaceId, id: i.id as string } },
  } satisfies BreakdownGroup['rows'][number]
}

/**
 * Investments grouped by investment account (P18): one group per account across all asset types,
 * biggest first, holdings without an account last under "Other". It uses the same `wrapperOf`
 * rule as the Investments page, so both pages agree on who holds what.
 * Each group carries its holdings count and its share of the portfolio, from `allocatePct`.
 */
export function accountGroups(
  items: readonly InvestmentView[],
  label: (assetType: string) => string,
  spaceId: string,
  accountNames: AccountNames = {},
): BreakdownGroup[] {
  const by = new Map<string, { label: string; items: InvestmentView[] }>()
  for (const i of items) {
    const w = wrapperOf(i, accountNames)
    const cur = by.get(w.key)
    if (cur) cur.items.push(i)
    else by.set(w.key, { label: w.label, items: [i] })
  }
  const groups = [...by.entries()]
    .map(([key, g]) => ({ key, label: g.label, items: g.items, ...sums(g.items) }))
    .sort((a, b) =>
      a.key === UNASSIGNED_KEY
        ? 1
        : b.key === UNASSIGNED_KEY
          ? -1
          : Number(b.value) === Number(a.value)
            ? a.label.localeCompare(b.label)
            : toDecimal(b.value).comparedTo(a.value),
    )
  const pcts = allocatePct(groups.map((g) => g.value))
  return groups.map((g, idx) => ({
    key: g.key,
    title: g.key === UNASSIGNED_KEY ? 'Other' : g.label,
    subtitle: `${g.items.length} ${g.items.length === 1 ? 'holding' : 'holdings'}${
      g.currency ? ` · ${pcts[idx]}%` : ''
    }`,
    holdings: g.items.length,
    share: g.currency ? (pcts[idx] as string) : null,
    ...(g.currency
      ? { total: { value: g.value, currency: g.currency }, pl: { amount: g.pl, pct: null } }
      : {}),
    rows: g.items.map((i) => rowOf(i, spaceId, `${i.symbol ?? ''} · ${label(i.assetType ?? '')}`)),
  }))
}

/**
 * The Assets page shows only the biggest named accounts (D-F56). Ranked by value (the order of
 * `accountGroups`); holdings with no broker or exchange are never shown as an account, they are
 * only counted in the "more" line. Each account carries its value, PnL amount (the server's per
 * holding figures, summed, display only) and its share of the portfolio. The PnL percent stays
 * null: the server sends a percent per asset type and wrapper, not per account across types, and
 * a client computed percent is not allowed.
 */
export function topAccounts(
  items: readonly InvestmentView[],
  label: (assetType: string) => string,
  spaceId: string,
  top = 3,
  accountNames: AccountNames = {},
): { groups: BreakdownGroup[]; moreAccounts: number; moreHoldings: number } {
  const all = accountGroups(items, label, spaceId, accountNames)
  const named = all.filter((g) => g.key !== UNASSIGNED_KEY)
  const shown = named.slice(0, top).map((g) => ({
    ...g,
    subtitle: `${g.share ? `${g.share}% of portfolio · ` : ''}${g.holdings} ${g.holdings === 1 ? 'holding' : 'holdings'}`,
  }))
  const rest = all.filter((g) => !shown.some((s) => s.key === g.key))
  return {
    groups: shown,
    moreAccounts: named.length - shown.length,
    moreHoldings: rest.reduce((n, g) => n + (g.holdings ?? 0), 0),
  }
}

/** Keeps at most `max` rows in each group and records how many were left out. */
export function capEach(groups: readonly BreakdownGroup[], max: number): BreakdownGroup[] {
  return groups.map((g) =>
    g.rows.length > max ? { ...g, rows: g.rows.slice(0, max), more: g.rows.length - max } : g,
  )
}

/**
 * The one pie of the Assets page: how the five groups compare. Every figure is the server's
 * (already in the base currency), so there is no client sum and no FX. Debt is a slice of its own,
 * so the shares are of the gross total, not of net worth. Zero or absent groups are left out.
 */
export function assetMixSlices(s: {
  cash?: string | null | undefined
  investments?: { value?: string | null | undefined } | null | undefined
  fixedAssets?: string | null | undefined
  receivables?: string | null | undefined
  liabilities?: string | null | undefined
}): PieSlice[] {
  const rows: Array<[string, string, string | null | undefined]> = [
    ['cash', 'Cash', s.cash],
    ['investments', 'Investments', s.investments?.value],
    ['fixed', 'Fixed assets', s.fixedAssets],
    ['owed', 'Money owed to you', s.receivables],
    ['debt', 'Debt', s.liabilities],
  ]
  return rows.flatMap(([key, name, amount]) =>
    amount && toDecimal(amount).greaterThan(0) ? [{ key, name, amount }] : [],
  )
}
