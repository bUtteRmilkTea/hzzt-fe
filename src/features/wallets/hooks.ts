import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSpace } from '@/app/providers/SpaceProvider'
import { api } from '@/shared/api/client'
import { invalidateMoney } from '@/shared/api/invalidate'
import { STATIC_STALE_TIME } from '@/shared/api/queryClient'
import { queryKeys } from '@/shared/api/queryKeys'
import type { WalletDTO, WalletList } from '@/shared/api/wallets'
import { type Period, periodToApiQuery } from '@/shared/period'

export {
  moveItem,
  sortWallets,
  useWallets,
  type WalletDTO,
  type WalletList,
} from '@/shared/api/wallets'

export function useWallet(spaceId: string, id: string) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).wallet(id),
    refetchOnWindowFocus: true,
    queryFn: async () =>
      (await api.GET('/spaces/{spaceId}/wallets/{id}', { params: { path: { spaceId, id } } })).data,
  })
}

/** What deleting a wallet touches (BE delete-impact). Only fetched while the confirmation is open. */
export function useWalletDeleteImpact(spaceId: string, id: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: [...queryKeys.space(spaceId).wallet(id), 'delete-impact'],
    retry: false,
    queryFn: async () =>
      (
        await api.GET('/spaces/{spaceId}/wallets/{id}/delete-impact', {
          params: { path: { spaceId, id } },
        })
      ).data ?? null,
  })
}

const PAGE_SIZE = 30

/** The wallet's transactions for a period, with the backend's cursor pagination. */
export function useWalletTransactions(
  spaceId: string,
  walletId: string,
  period: Period,
  limit = PAGE_SIZE,
  enabled = true,
) {
  return useInfiniteQuery({
    enabled,
    queryKey: queryKeys.space(spaceId).transactions({ walletId, period, limit }),
    refetchOnWindowFocus: true,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const { data } = await api.GET('/spaces/{spaceId}/transactions', {
        params: {
          path: { spaceId },
          query: { walletIds: [walletId], ...periodToApiQuery(period), limit, cursor: pageParam },
        },
      })
      return { items: data?.items ?? [], nextCursor: data?.nextCursor || undefined }
    },
    getNextPageParam: (last) => last.nextCursor,
  })
}

export function useCardPresets() {
  return useQuery({
    queryKey: queryKeys.walletCardPresets(),
    staleTime: STATIC_STALE_TIME,
    queryFn: async () => (await api.GET('/wallet-card-presets')).data ?? [],
  })
}

export function useCardTemplates() {
  return useQuery({
    queryKey: queryKeys.walletCardTemplates(),
    staleTime: STATIC_STALE_TIME,
    queryFn: async () => (await api.GET('/wallet-card-templates')).data ?? [],
  })
}

/** Optimistic reorder: the list reorders at once, and snaps back if the server refuses. */
export function useReorderWallets(spaceId: string) {
  const queryClient = useQueryClient()
  const key = queryKeys.space(spaceId).wallets()
  return useMutation({
    mutationFn: async (ids: string[]) =>
      api.PUT('/spaces/{spaceId}/wallets/order', { params: { path: { spaceId } }, body: { ids } }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<WalletList>(key)
      if (previous) {
        const byId = new Map(previous.items.map((w) => [w.id, w]))
        const items = ids.map((id) => byId.get(id)).filter((w): w is WalletDTO => Boolean(w))
        queryClient.setQueryData<WalletList>(key, { ...previous, items })
      }
      return { previous }
    },
    onError: (_e, _ids, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

/** Run after any mutation that changes balances. */
export function useInvalidateMoney(spaceId: string) {
  const queryClient = useQueryClient()
  return () => invalidateMoney(queryClient, spaceId)
}

// --- sharing (P20) -----------------------------------------------------------------

/** Wallets shared into this space by another space's owner: read-only, with `myBalance`. */
export function useSharedInWallets(spaceId: string) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).walletsShared(),
    queryFn: async (): Promise<WalletDTO[]> => {
      const { data } = await api.GET('/spaces/{spaceId}/wallets', {
        params: { path: { spaceId }, query: { include: 'shared' } },
      })
      return (data?.items ?? []).filter((w) => w.ownership === 'SHARED_IN')
    },
  })
}

export function useWalletParticipants(spaceId: string, id: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).walletParticipants(id),
    enabled,
    queryFn: async () =>
      (
        await api.GET('/spaces/{spaceId}/wallets/{id}/participants', {
          params: { path: { spaceId, id } },
        })
      ).data?.items ?? [],
  })
}

const asBody = (v: unknown): never => v as never

export function useSetWalletParticipants(id: string) {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { participants: Array<Record<string, unknown>> }) =>
      (
        await api.PUT('/spaces/{spaceId}/wallets/{id}/participants', {
          params: { path: { spaceId: space.id, id } },
          body: asBody(body),
        })
      ).data,
    meta: { silent: true },
    onSuccess: async () => {
      const keys = queryKeys.space(space.id)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.wallets(), exact: true }),
        queryClient.invalidateQueries({ queryKey: keys.wallet(id), exact: true }),
        queryClient.invalidateQueries({ queryKey: keys.walletParticipants(id), exact: true }),
      ])
    },
  })
}

export function useSharedWalletInvitations() {
  return useQuery({
    queryKey: queryKeys.sharedWalletInvitations(),
    queryFn: async () => (await api.GET('/me/shared-wallet-invitations')).data ?? [],
  })
}

export function useAnswerWalletInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (v: { participantId: string; accept: { spaceId: string } | null }) =>
      v.accept
        ? api.POST('/me/shared-wallet-invitations/{participantId}/accept', {
            params: { path: { participantId: v.participantId } },
            body: v.accept,
          })
        : api.POST('/me/shared-wallet-invitations/{participantId}/decline', {
            params: { path: { participantId: v.participantId } },
          }),
    meta: { silent: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.sharedWalletInvitations() }),
  })
}
