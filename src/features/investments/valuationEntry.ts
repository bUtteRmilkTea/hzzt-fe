import { parseInput, toDecimal } from '@/shared/money'

export type EntryMode = 'NAV' | 'PNL'

export interface EntryInput {
  asOf: string
  mode: EntryMode
  /** NAV per unit, as typed. */
  nav: string
  /** The size of the PnL, as typed, without a sign: the sign comes from `loss`. */
  pnl: string
  loss: boolean
  note: string
}

export interface ValuationBody {
  asOf: string
  nav?: string
  pnl?: string
  note?: string
}

const NUMBER = /^\d+(\.\d{1,8})?$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** The NAV as the API wants it: digits and at most 8 decimals, grouping commas removed. */
export function cleanNav(raw: string): string | null {
  const s = raw.replace(/[\s,]/g, '')
  return NUMBER.test(s) ? s : null
}

/** The signed PnL as the API wants it, or null when the typed size is not a number. Zero is never negative. */
export function signedPnl(raw: string, loss: boolean, currency: string): string | null {
  const size = parseInput(raw, currency)
  if (size === null || size.startsWith('-')) return null
  return loss && toDecimal(size).greaterThan(0) ? `-${size}` : size
}

/** The request for what the user typed, or null while the form is not valid. Exactly one of nav / pnl is sent. */
export function buildBody(i: EntryInput, currency: string): ValuationBody | null {
  if (!DATE.test(i.asOf)) return null
  const note = i.note.trim()
  const base: ValuationBody = { asOf: i.asOf, ...(note ? { note } : {}) }
  if (i.mode === 'NAV') {
    const nav = cleanNav(i.nav)
    return nav === null ? null : { ...base, nav }
  }
  const pnl = signedPnl(i.pnl, i.loss, currency)
  return pnl === null ? null : { ...base, pnl }
}

/**
 * A hint of what a PnL will give, for the form only: the server computes the stored value. Null when the
 * cost is unknown or the loss is bigger than the cost.
 */
export function pnlPreview(
  costBasis: string,
  pnl: string,
): { value: string; pct: string | null } | null {
  if (!costBasis) return null
  const cost = toDecimal(costBasis)
  const value = cost.plus(toDecimal(pnl))
  if (value.isNegative()) return null
  return {
    value: value.toFixed(2),
    pct: cost.isZero() ? null : toDecimal(pnl).div(cost).times(100).toFixed(2),
  }
}
