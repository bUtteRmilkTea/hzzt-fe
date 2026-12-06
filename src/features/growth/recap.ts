import type { RecapMonth } from '@/shared/api/networth'

/** "2026-10" as "Oct 2026" (the server's months are UTC calendar months). */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return month
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)))
}

const num = (s: string) => Number(s)

/** Server-given sign of a change: 'up', 'down' or 'flat'. Display only; the amounts come from the server. */
export function changeTone(m: Pick<RecapMonth, 'changeAmount'>): 'up' | 'down' | 'flat' | null {
  if (m.changeAmount === null) return null
  const n = num(m.changeAmount)
  return n > 0 ? 'up' : n < 0 ? 'down' : 'flat'
}

export interface Component {
  key: 'cash' | 'investments' | 'fixedAssets' | 'receivables' | 'liabilities'
  label: string
}

/** The breakdown lines of a month; liabilities are debts, so they are labelled and shown apart. */
export const COMPONENTS: readonly Component[] = [
  { key: 'cash', label: 'Cash' },
  { key: 'investments', label: 'Investments' },
  { key: 'fixedAssets', label: 'Fixed assets' },
  { key: 'receivables', label: 'Money owed to you' },
  { key: 'liabilities', label: 'Debts' },
]

const ZERO = /^-?0+(\.0+)?$/

/** Cash-only spaces and young spaces have empty lines: leave them out of the breakdown. */
export function visibleComponents(m: RecapMonth, cashOnly: boolean): Component[] {
  return COMPONENTS.filter((c) => (cashOnly ? c.key === 'cash' : !ZERO.test(m[c.key] || '0')))
}
