import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSpace } from '@/app/providers/SpaceProvider'
import { api } from '@/shared/api/client'
import { invalidateMoney } from '@/shared/api/invalidate'
import { queryKeys } from '@/shared/api/queryKeys'
import { toMoneyString } from '@/shared/money'
import type { ValuationBody } from './valuationEntry'

export interface ValuationItem {
  id: string
  asOf: string
  nav: string
  value: string
  costBasis: string
  pnl: string
  pnlPct: string | null
  /** What the user typed. `pnlInput` is set only for a PNL entry. */
  entryMode: 'NAV' | 'PNL'
  pnlInput: string | null
  /** Market move since the previous valuation; null for the oldest. */
  change: { value: string; pct: string | null } | null
  note: string | null
  isLatest: boolean
}

export interface ValuationList {
  currency: string
  items: ValuationItem[]
}

const orNull = (v: unknown): string | null =>
  v === undefined || v === null || v === '' ? null : toMoneyString(v)

/** The dated NAV / PnL entries of a mutual fund, newest first (owner only; other users get a 403). */
export function useInvestmentValuations(investmentId: string, enabled = true) {
  const { space } = useSpace()
  return useQuery({
    enabled,
    queryKey: queryKeys.space(space.id).investmentValuations(investmentId),
    queryFn: async (): Promise<ValuationList> => {
      const d = (
        await api.GET('/spaces/{spaceId}/investments/{id}/valuations', {
          params: { path: { spaceId: space.id, id: investmentId } },
        })
      ).data
      return {
        currency: d?.currency ?? '',
        items: (d?.items ?? []).map((v) => ({
          id: v.id ?? '',
          asOf: v.asOf ?? '',
          nav: toMoneyString(v.nav),
          value: toMoneyString(v.value),
          costBasis: toMoneyString(v.costBasis),
          pnl: toMoneyString(v.pnl),
          pnlPct: orNull(v.pnlPct),
          entryMode: v.entryMode === 'PNL' ? 'PNL' : 'NAV',
          pnlInput: orNull(v.pnlInput),
          change: v.changeFromPrevious
            ? {
                value: toMoneyString(v.changeFromPrevious.value),
                pct: orNull(v.changeFromPrevious.pct),
              }
            : null,
          note: v.note ?? null,
          isLatest: Boolean(v.isLatest),
        })),
      }
    },
  })
}

/** Records a NAV or a total PnL for a date. A second entry for the same date replaces the first. */
export function useAddValuation(investmentId: string) {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: ValuationBody) =>
      (
        await api.POST('/spaces/{spaceId}/investments/{id}/valuations', {
          params: { path: { spaceId: space.id, id: investmentId } },
          body,
        })
      ).data,
    meta: { silent: true },
    onSettled: () => invalidateMoney(queryClient, space.id),
  })
}

export function useDeleteValuation(investmentId: string) {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (valuationId: string) =>
      (
        await api.DELETE('/spaces/{spaceId}/investments/{id}/valuations/{valuationId}', {
          params: { path: { spaceId: space.id, id: investmentId, valuationId } },
        })
      ).data,
    meta: { silent: true },
    onSettled: () => invalidateMoney(queryClient, space.id),
  })
}
