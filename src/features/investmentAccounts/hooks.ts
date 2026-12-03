import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSpace } from '@/app/providers/SpaceProvider'
import { api } from '@/shared/api/client'
import { invalidateMoney } from '@/shared/api/invalidate'
import { queryKeys } from '@/shared/api/queryKeys'

export {
  useAccountNames,
  useCreateInvestmentAccount,
  useInvestmentAccounts,
} from '@/shared/api/investmentAccounts'

const asBody = (v: unknown): never => v as never

export function useInvestmentAccount(spaceId: string, id: string) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).investmentAccount(id),
    queryFn: async () =>
      (
        await api.GET('/spaces/{spaceId}/investment-accounts/{id}', {
          params: { path: { spaceId, id } },
        })
      ).data,
  })
}

export function useUpdateInvestmentAccount(id: string) {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { name?: string; archived?: boolean }) =>
      (
        await api.PATCH('/spaces/{spaceId}/investment-accounts/{id}', {
          params: { path: { spaceId: space.id, id } },
          body,
        })
      ).data,
    meta: { silent: true },
    onSuccess: async () => {
      const keys = queryKeys.space(space.id)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.investmentAccounts() }),
        queryClient.invalidateQueries({ queryKey: keys.investmentAccount(id) }),
      ])
    },
  })
}

export function useDeleteInvestmentAccount() {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      api.DELETE('/spaces/{spaceId}/investment-accounts/{id}', {
        params: { path: { spaceId: space.id, id } },
      }),
    meta: { silent: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.space(space.id).investmentAccounts() }),
  })
}

export function useAccountParticipants(spaceId: string, id: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).investmentAccountParticipants(id),
    enabled,
    queryFn: async () =>
      (
        await api.GET('/spaces/{spaceId}/investment-accounts/{id}/participants', {
          params: { path: { spaceId, id } },
        })
      ).data?.items ?? [],
  })
}

export function useSetAccountParticipants(id: string) {
  const { space } = useSpace()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { participants: Array<Record<string, unknown>> }) =>
      (
        await api.PUT('/spaces/{spaceId}/investment-accounts/{id}/participants', {
          params: { path: { spaceId: space.id, id } },
          body: asBody(body),
        })
      ).data,
    meta: { silent: true },
    onSuccess: async () => {
      const keys = queryKeys.space(space.id)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.investmentAccounts(), exact: true }),
        queryClient.invalidateQueries({ queryKey: keys.investmentAccount(id), exact: true }),
        queryClient.invalidateQueries({
          queryKey: keys.investmentAccountParticipants(id),
          exact: true,
        }),
      ])
    },
  })
}

export function useSharedAccountInvitations(enabled = true) {
  return useQuery({
    enabled,
    queryKey: queryKeys.sharedAccountInvitations(),
    queryFn: async () => (await api.GET('/me/shared-investment-account-invitations')).data ?? [],
  })
}

export function useAnswerAccountInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (v: { participantId: string; accept: { spaceId: string } | null }) =>
      v.accept
        ? api.POST('/me/shared-investment-account-invitations/{participantId}/accept', {
            params: { path: { participantId: v.participantId } },
            body: v.accept,
          })
        : api.POST('/me/shared-investment-account-invitations/{participantId}/decline', {
            params: { path: { participantId: v.participantId } },
          }),
    meta: { silent: true },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.sharedAccountInvitations() }),
  })
}

/** Run after any mutation that changes an account's investments (moving one in/out). */
export function useInvalidateAccounts(spaceId: string) {
  const queryClient = useQueryClient()
  return () => {
    void invalidateMoney(queryClient, spaceId)
    return queryClient.invalidateQueries({
      queryKey: queryKeys.space(spaceId).investmentAccounts(),
    })
  }
}
