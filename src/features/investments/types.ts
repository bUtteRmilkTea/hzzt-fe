import type { components } from '@/shared/api/schema'

type S = components['schemas']

export type InvestmentDTO = S['investments.InvestmentDTO']
export type TypeMeta = S['investments.TypeMeta']
export type FieldMeta = S['investments.FieldMeta']
export type ParticipantDTO = S['investments.ParticipantDTO']
export type AssetType = 'CRYPTO' | 'ID_STOCK' | 'US_STOCK' | 'MUTUAL_FUND' | 'GLOBAL_ETF'

/** `accountId` (P18) is now a real field of InvestmentDTO; this alias just keeps call sites unchanged. */
export type InvestmentView = InvestmentDTO

/** The spec types `valuation` as an opaque object; this is the real shape (backend valuation.go). */
export interface Valuation {
  price: string
  priceSource: 'MARKET' | 'MANUAL' | 'MANUAL_VALUE'
  priceAsOf: string | null
  isStale: boolean
  marketValue: string
  costBasis: string
  unrealizedPl: string
  unrealizedPlPct: string | null
  base: {
    currency: string
    marketValue: string
    costBasis: string
    unrealizedPl: string
    fxRate: string
  } | null
  warnings: Array<{ code?: string; label?: string; message?: string }>
}
