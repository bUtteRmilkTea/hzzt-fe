import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSpace } from '@/app/providers/SpaceProvider'
import { api } from './client'
import { queryKeys } from './queryKeys'
import type { components } from './schema'

export type AccountDTO = components['schemas']['investmentaccounts.AccountDTO']
export type AccountKind = 'SECURITIES' | 'EXCHANGE' | 'FUNDS'

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  SECURITIES: 'Securities account',
  EXCHANGE: 'Exchange',
  FUNDS: 'Funds account',
}

/**
 * The account kind an asset type belongs to (mirrors the backend's KindForAssetType, P18):
 * SECURITIES holds ID_STOCK/US_STOCK, EXCHANGE holds CRYPTO, FUNDS holds MUTUAL_FUND/GLOBAL_ETF.
 */
export function kindForAssetType(assetType: string): AccountKind | null {
  switch (assetType) {
    case 'ID_STOCK':
    case 'US_STOCK':
      return 'SECURITIES'
    case 'CRYPTO':
      return 'EXCHANGE'
    case 'MUTUAL_FUND':
    case 'GLOBAL_ETF':
      return 'FUNDS'
    default:
      return null
  }
}

/** This space's own investment accounts (owner only; shared-in ones are listed separately). */
export function useInvestmentAccounts(spaceId: string) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).investmentAccounts(),
    queryFn: async (): Promise<AccountDTO[]> =>
      (await api.GET('/spaces/{spaceId}/investment-accounts', { params: { path: { spaceId } } }))
        .data?.items ?? [],
  })
}

/** Id -> display name, for grouping investments by account (P18). */
export function useAccountNames(spaceId: string): Record<string, string> {
  const accounts = useInvestmentAccounts(spaceId)
  const out: Record<string, string> = {}
  for (const a of accounts.data ?? []) if (a.id) out[a.id] = a.name ?? ''
  return out
}

export function useCreateInvestmentAccount() {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { name: string; kind: AccountKind }) =>
      (
        await api.POST('/spaces/{spaceId}/investment-accounts', {
          params: { path: { spaceId: space.id } },
          body,
        })
      ).data,
    meta: { silent: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.space(space.id).investmentAccounts() }),
  })
}
