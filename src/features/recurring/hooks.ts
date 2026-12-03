import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { invalidateMoney } from '@/shared/api/invalidate'
import { queryKeys } from '@/shared/api/queryKeys'
import type { components } from '@/shared/api/schema'

type S = components['schemas']
export type PlanDTO = S['recurring.PlanDTO']
export type PlanList = S['recurring.ListResponse']

/** The spec leaves the PATCH body's nullable fields as opaque objects; `null` clears them. */
const asBody = (v: unknown): never => v as never

export function usePlans(spaceId: string) {
  return useQuery({
    queryKey: queryKeys.space(spaceId).recurringPlans(),
    refetchOnWindowFocus: true,
    queryFn: async () =>
      (await api.GET('/spaces/{spaceId}/recurring-plans', { params: { path: { spaceId } } }))
        .data as PlanList | undefined,
  })
}

/** How many plans wait for a confirmation today; drives the sidebar badge. */
export function useDueCount(spaceId: string): number {
  const plans = usePlans(spaceId)
  return plans.data?.dueCount ?? 0
}

function useRefreshPlans(spaceId: string) {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.space(spaceId).recurringPlans() })
}

export function useCreatePlan(spaceId: string) {
  const refresh = useRefreshPlans(spaceId)
  return useMutation({
    mutationFn: async (body: S['recurring.createRequest']) =>
      (await api.POST('/spaces/{spaceId}/recurring-plans', { params: { path: { spaceId } }, body }))
        .data,
    meta: { silent: true },
    onSettled: refresh,
  })
}

export function useUpdatePlan(spaceId: string, id: string) {
  const refresh = useRefreshPlans(spaceId)
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (
        await api.PATCH('/spaces/{spaceId}/recurring-plans/{id}', {
          params: { path: { spaceId, id } },
          body: asBody(body),
        })
      ).data,
    meta: { silent: true },
    onSettled: refresh,
  })
}

export function useDeletePlan(spaceId: string) {
  const refresh = useRefreshPlans(spaceId)
  return useMutation({
    mutationFn: async (id: string) =>
      api.DELETE('/spaces/{spaceId}/recurring-plans/{id}', { params: { path: { spaceId, id } } }),
    meta: { silent: true },
    onSettled: refresh,
  })
}

/** Confirming records a real transaction, so wallets, history and net worth refetch too. */
export function useConfirmPlan(spaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (v: { id: string; amount?: string }) =>
      (
        await api.POST('/spaces/{spaceId}/recurring-plans/{id}/confirm', {
          params: { path: { spaceId, id: v.id } },
          body: v.amount ? { amount: v.amount } : {},
        })
      ).data,
    meta: { silent: true },
    onSettled: () =>
      Promise.all([
        invalidateMoney(queryClient, spaceId),
        queryClient.invalidateQueries({ queryKey: queryKeys.space(spaceId).recurringPlans() }),
      ]),
  })
}

export function useSkipPlan(spaceId: string) {
  const refresh = useRefreshPlans(spaceId)
  return useMutation({
    mutationFn: async (id: string) =>
      (
        await api.POST('/spaces/{spaceId}/recurring-plans/{id}/skip', {
          params: { path: { spaceId, id } },
        })
      ).data,
    meta: { silent: true },
    onSettled: refresh,
  })
}
