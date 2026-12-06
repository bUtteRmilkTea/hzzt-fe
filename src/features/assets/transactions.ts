import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { invalidateMoney } from '@/shared/api/invalidate'
import { queryKeys } from '@/shared/api/queryKeys'
import { parseInput, toDecimal, toMoneyString } from '@/shared/money'

export type TxKind = 'BUY' | 'SELL'

export interface AssetTx {
  id: string
  kind: TxKind
  occurredOn: string
  amount: string
  /** SELL only. */
  valueSold: string | null
  realizedGain: string | null
  note: string | null
  /** The one transaction that can be undone now. */
  canDelete: boolean
}

export interface TxBody {
  kind: TxKind
  occurredOn: string
  amount: string
  valueSold?: string
  note?: string
}

const orNull = (v: unknown): string | null =>
  v === undefined || v === null || v === '' ? null : toMoneyString(v)

/** The purchases and sales of a fixed asset, newest first. */
export function useAssetTransactions(spaceId: string, id: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: queryKeys.space(spaceId).manualAssetTransactions(id),
    queryFn: async (): Promise<AssetTx[]> => {
      const d = (
        await api.GET('/spaces/{spaceId}/manual-assets/{id}/transactions', {
          params: { path: { spaceId, id } },
        })
      ).data
      return (d?.items ?? []).map((t) => ({
        id: t.id ?? '',
        kind: t.kind === 'SELL' ? 'SELL' : 'BUY',
        occurredOn: t.occurredOn ?? '',
        amount: toMoneyString(t.amount),
        valueSold: orNull(t.valueSold),
        realizedGain: orNull(t.realizedGain),
        note: t.note ?? null,
        canDelete: Boolean(t.canDelete),
      }))
    },
  })
}

/** A purchase or sale moves the asset value, cost and net worth, never a wallet. */
export function useAddAssetTransaction(spaceId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: TxBody) =>
      (
        await api.POST('/spaces/{spaceId}/manual-assets/{id}/transactions', {
          params: { path: { spaceId, id } },
          body,
        })
      ).data,
    meta: { silent: true },
    onSettled: () => invalidateMoney(queryClient, spaceId),
  })
}

export function useDeleteAssetTransaction(spaceId: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (txId: string) =>
      (
        await api.DELETE('/spaces/{spaceId}/manual-assets/{id}/transactions/{txId}', {
          params: { path: { spaceId, id, txId } },
        })
      ).data,
    meta: { silent: true },
    onSettled: () => invalidateMoney(queryClient, spaceId),
  })
}

export interface TxInput {
  kind: TxKind
  occurredOn: string
  amount: string
  valueSold: string
  note: string
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** What is wrong with the form, as the user should read it; null when it can be sent. */
export function txProblem(i: TxInput, currency: string, currentValue: string): string | null {
  if (!DATE.test(i.occurredOn)) return 'Pick a date.'
  const amount = parseInput(i.amount, currency)
  if (i.amount === '' || amount === null) {
    return i.kind === 'BUY' ? 'Enter what you paid.' : 'Enter what you received (0 if given away).'
  }
  if (i.kind === 'BUY' && !toDecimal(amount).greaterThan(0)) return 'Enter what you paid.'
  if (i.kind === 'SELL') {
    const sold = parseInput(i.valueSold, currency)
    if (i.valueSold === '' || sold === null || !toDecimal(sold).greaterThan(0)) {
      return 'Enter how much of its value you sold.'
    }
    if (toDecimal(sold).greaterThan(toDecimal(currentValue))) {
      return 'That is more than the asset is worth.'
    }
  }
  return null
}

/** The request for a valid form, or null. Amounts are normalised to the currency's decimals. */
export function buildTxBody(i: TxInput, currency: string, currentValue: string): TxBody | null {
  if (txProblem(i, currency, currentValue) !== null) return null
  const note = i.note.trim()
  const body: TxBody = {
    kind: i.kind,
    occurredOn: i.occurredOn,
    amount: parseInput(i.amount, currency) as string,
    ...(note ? { note } : {}),
  }
  if (i.kind === 'SELL') body.valueSold = parseInput(i.valueSold, currency) as string
  return body
}

/**
 * A hint of the gain on a sale, for the form only (the server books the real figure): the cost leaves in
 * proportion to the value sold, all of it for a full sale.
 */
export function salePreview(
  costBasis: string,
  currentValue: string,
  valueSold: string,
  proceeds: string,
): { costRemoved: string; gain: string } | null {
  const value = toDecimal(currentValue)
  const sold = toDecimal(valueSold)
  if (!value.greaterThan(0) || !sold.greaterThan(0) || sold.greaterThan(value)) return null
  const cost = toDecimal(costBasis)
  const removed = sold.equals(value) ? cost : cost.times(sold).div(value)
  return { costRemoved: removed.toFixed(2), gain: toDecimal(proceeds).minus(removed).toFixed(2) }
}
