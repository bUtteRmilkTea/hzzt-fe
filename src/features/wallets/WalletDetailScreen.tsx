import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { ArrowLeftRight, Ellipsis, Palette, Pencil, Plus, Share2, Star, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { api } from '@/shared/api/client'
import { errorMessage, toAppError } from '@/shared/api/errors'
import { periodFromSearch, periodToSearch } from '@/shared/period'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { PeriodPicker } from '@/shared/ui/PeriodPicker'
import { SheetShell } from '@/shared/ui/SheetShell'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import { DayGroupHeader, TransactionRow } from '@/shared/ui/TransactionRow'
import { WalletCard } from '@/shared/ui/WalletCard'
import { prefsOf } from './display'
import {
  useInvalidateMoney,
  useWallet,
  useWalletDeleteImpact,
  useWalletParticipants,
  useWalletTransactions,
} from './hooks'
import { TopUpSheet } from './TopUpSheet'

const TYPE_LABELS: Record<string, string> = {
  BANK: 'Bank',
  E_WALLET: 'E-wallet',
  CASH: 'Cash',
  OTHER: 'Other',
}

const rowBtn =
  'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left hover:bg-surface-3'

export function WalletDetailScreen() {
  const { space } = useSpace()
  const { id } = useParams({ from: '/_authed/s/$spaceId/wallets/$id/' })
  const search = useSearch({ from: '/_authed/s/$spaceId/wallets/$id/' })
  const navigate = useNavigate()
  const toast = useToast()
  const invalidateMoney = useInvalidateMoney(space.id)
  const period = periodFromSearch(search)
  const wallet = useWallet(space.id, id)
  const members = useWalletParticipants(
    space.id,
    id,
    Boolean(wallet.data?.isShared) || wallet.data?.ownership === 'SHARED_IN',
  )
  const txns = useWalletTransactions(space.id, id, period)
  const [menu, setMenu] = useState(false)
  const [topUp, setTopUp] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmForce, setConfirmForce] = useState(false)

  const favourite = useMutation({
    mutationFn: async (isFavorite: boolean) =>
      (
        await api.PATCH('/spaces/{spaceId}/wallets/{id}', {
          params: { path: { spaceId: space.id, id } },
          body: { isFavorite },
        })
      ).data,
    meta: { silent: true },
    onSuccess: () => invalidateMoney(),
    onError: (err) => toast.show(errorMessage(err), 'error'),
  })

  const remove = useMutation({
    mutationFn: async (force: boolean) =>
      api.DELETE('/spaces/{spaceId}/wallets/{id}', {
        params: { path: { spaceId: space.id, id }, query: force ? { force: true } : {} },
      }),
    meta: { silent: true },
    onSuccess: async () => {
      await invalidateMoney()
      toast.show('Wallet deleted', 'success')
      await navigate({ to: '/s/$spaceId/wallets', params: { spaceId: space.id } })
    },
    onError: (err) => {
      setConfirmDelete(false)
      const code = toAppError(err).code
      if (code === 'WALLET_HAS_BALANCE' || code === 'WALLET_HAS_TRANSACTIONS') setConfirmForce(true)
      else toast.show(errorMessage(err), 'error')
    },
  })

  // Delete impact (F35-T03): the server's counts. If that call fails, count the wallet's loaded
  // transactions, all time, and say "at least" when there are more pages.
  const serverImpact = useWalletDeleteImpact(space.id, id, confirmDelete)
  const impact = useWalletTransactions(
    space.id,
    id,
    { kind: 'preset', preset: 'ALL_TIME' },
    100,
    confirmDelete && serverImpact.isError,
  )

  const groups = useMemo(() => {
    const byDay = new Map<string, NonNullable<typeof txns.data>['pages'][number]['items']>()
    for (const page of txns.data?.pages ?? []) {
      for (const t of page.items) {
        const day = (t.occurredAt ?? '').slice(0, 10)
        byDay.set(day, [...(byDay.get(day) ?? []), t])
      }
    }
    return [...byDay.entries()]
  }, [txns.data])

  if (wallet.isPending)
    return (
      <Page width="wide">
        <Skeleton className="aspect-[1.7/1]" />
      </Page>
    )
  if (wallet.isError || !wallet.data) {
    return (
      <Page width="wide">
        <EmptyState
          title="Couldn't load this wallet"
          description={wallet.isError ? errorMessage(wallet.error) : undefined}
          action={<Button onClick={() => void wallet.refetch()}>Try again</Button>}
        />
      </Page>
    )
  }

  const w = wallet.data
  const currency = w.currency ?? ''
  const sharedIn = w.ownership === 'SHARED_IN'

  return (
    <Page width="wide" gap={5}>
      <PageHeader
        title={w.name ?? 'Wallet'}
        action={
          sharedIn ? undefined : (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Wallet options"
              onClick={() => setMenu(true)}
            >
              <Ellipsis aria-hidden className="size-6" />
            </Button>
          )
        }
      />
      {w.isShared || sharedIn ? (
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
            {sharedIn ? 'Shared with you' : 'Shared'}
          </span>
          {sharedIn ? (
            <p className="text-sm text-label-secondary">
              Your share: {((w.myShareBps ?? 0) / 100).toFixed(2)}% ·{' '}
              <Amount value={w.myBalance ?? '0'} currency={currency} />
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-8">
        <WalletCard
          size="compact"
          name={w.name ?? ''}
          icon={w.icon ?? '💳'}
          balance={w.balance ?? '0'}
          currency={currency}
          type={w.type ?? 'OTHER'}
          cardStyle={w.cardStyle}
          isFavorite={w.isFavorite}
          display={prefsOf(w)}
        />
        <div className="flex flex-col gap-4">
          <p className="text-sm text-label-secondary lg:text-base">
            Balance{' '}
            <Amount
              animate
              value={w.balance ?? '0'}
              currency={currency}
              className="font-semibold text-label lg:text-2xl"
            />
          </p>
          {sharedIn ? null : (
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => setTopUp(true)}>
                <Plus aria-hidden className="size-5" />
                Add balance
              </Button>
              <Button variant="secondary" className="flex-1" asChild>
                <Link
                  to="/s/$spaceId/transactions/new"
                  params={{ spaceId: space.id }}
                  search={{
                    type: 'TRANSFER',
                    from: id,
                    returnTo: `/s/${space.id}/wallets/${id}`,
                  }}
                >
                  <ArrowLeftRight aria-hidden className="size-5" />
                  Transfer
                </Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {members.data && members.data.length > 0 ? (
        <Card className="flex flex-col gap-3" data-testid="wallet-members">
          <h2 className="text-lg font-medium">Members</h2>
          <ul className="flex flex-col divide-y divide-border">
            {members.data.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">
                  {m.displayName}
                  {m.isMe ? ' (you)' : ''}
                </span>
                <span className="tabular text-right">
                  {m.sharePct}% · <Amount value={m.amount ?? '0'} currency={currency} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {sharedIn ? null : (
        <div className="grid items-start gap-6 xl:grid-cols-12 xl:gap-8">
          <section
            aria-labelledby="txn-heading"
            className="flex min-w-0 flex-col gap-2 xl:col-span-8"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="txn-heading" className="text-lg font-medium">
                Transactions
              </h2>
              <PeriodPicker
                value={period}
                onChange={(p) =>
                  navigate({
                    to: '/s/$spaceId/wallets/$id',
                    params: { spaceId: space.id, id },
                    search: periodToSearch(p),
                    replace: true,
                  })
                }
              />
            </div>

            {txns.isPending ? (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : txns.isError ? (
              <EmptyState
                title="Couldn't load transactions"
                action={<Button onClick={() => void txns.refetch()}>Try again</Button>}
              />
            ) : groups.length === 0 ? (
              <EmptyState
                title="No transactions in this period"
                description="Try a longer period."
              />
            ) : (
              <>
                {groups.map(([day, items]) => (
                  <div key={day}>
                    <DayGroupHeader date={day} />
                    <ul className="divide-y divide-border">
                      {items.map((t) => (
                        <li key={t.id}>
                          <Link
                            to="/s/$spaceId/transactions/$id"
                            params={{ spaceId: space.id, id: t.id as string }}
                            className="block"
                          >
                            <TransactionRow transaction={t} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {txns.hasNextPage ? (
                  <Button
                    variant="secondary"
                    disabled={txns.isFetchingNextPage}
                    onClick={() => void txns.fetchNextPage()}
                  >
                    {txns.isFetchingNextPage ? 'Loading…' : 'Load more'}
                  </Button>
                ) : null}
              </>
            )}
          </section>

          <aside
            aria-label="Wallet details"
            data-testid="wallet-side"
            className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:col-span-4"
          >
            <Card className="flex flex-col gap-3">
              <h2 className="text-lg font-medium">Details</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <dt className="text-label-secondary">Type</dt>
                <dd className="text-right">{TYPE_LABELS[w.type ?? 'OTHER'] ?? w.type}</dd>
                <dt className="text-label-secondary">Currency</dt>
                <dd className="text-right">{currency}</dd>
                <dt className="text-label-secondary">Balance</dt>
                <dd className="text-right">
                  <Amount value={w.balance ?? '0'} currency={currency} />
                </dd>
              </dl>
            </Card>
            {w.reserved && w.reserved !== '0' ? (
              <div
                className="flex flex-col gap-1 rounded-lg border border-border bg-surface-1 px-4 py-3 text-sm"
                data-testid="reserve-lines"
              >
                <p className="flex justify-between">
                  <span className="text-label-secondary">Reserved for goals</span>
                  <Amount value={w.reserved} currency={currency} />
                </p>
                <p className="flex justify-between">
                  <span className="text-label-secondary">Available</span>
                  <Amount
                    value={w.available ?? '0'}
                    currency={currency}
                    className="font-semibold"
                  />
                </p>
                {/* A warning, never an error: spending can take a wallet below what is reserved in it. */}
                {w.overReserved ? (
                  <p role="status" className="pt-1 text-warning">
                    This wallet has less than is reserved in it.
                  </p>
                ) : null}
              </div>
            ) : null}
          </aside>
        </div>
      )}

      <SheetShell open={menu} onOpenChange={setMenu} title="Wallet options">
        <ul className="flex flex-col">
          <li>
            <Link
              to="/s/$spaceId/wallets/$id/edit"
              params={{ spaceId: space.id, id }}
              className={rowBtn}
            >
              <Pencil aria-hidden className="size-5" /> Edit wallet
            </Link>
          </li>
          <li>
            <Link
              to="/s/$spaceId/wallets/$id/card"
              params={{ spaceId: space.id, id }}
              className={rowBtn}
            >
              <Palette aria-hidden className="size-5" /> Card style
            </Link>
          </li>
          <li>
            <Link
              to="/s/$spaceId/wallets/$id/sharing"
              params={{ spaceId: space.id, id }}
              className={rowBtn}
            >
              <Share2 aria-hidden className="size-5" /> Share this wallet
            </Link>
          </li>
          <li>
            <button
              type="button"
              className={rowBtn}
              onClick={() => {
                setMenu(false)
                favourite.mutate(!w.isFavorite)
              }}
            >
              <Star aria-hidden className="size-5" />{' '}
              {w.isFavorite ? 'Remove from favourites' : 'Add to favourites'}
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`${rowBtn} text-negative`}
              onClick={() => {
                setMenu(false)
                setConfirmDelete(true)
              }}
            >
              <Trash2 aria-hidden className="size-5" /> Delete wallet
            </button>
          </li>
        </ul>
      </SheetShell>

      {topUp ? (
        <TopUpSheet walletId={id} currency={currency} onClose={() => setTopUp(false)} />
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this wallet?"
        description={
          serverImpact.data ? serverImpactText(serverImpact.data) : deleteImpactText(impact)
        }
        confirmLabel="Delete wallet"
        destructive
        pending={remove.isPending}
        onConfirm={() => remove.mutate(needsForce(serverImpact.data))}
      />
      <ConfirmDialog
        open={confirmForce}
        onOpenChange={setConfirmForce}
        title="This wallet still has money in it"
        description="Deleting it now will remove its balance and history. This can't be undone. Move the money to another wallet first if you want to keep it."
        confirmLabel="Delete anyway"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          setConfirmForce(false)
          remove.mutate(true)
        }}
      />
    </Page>
  )
}

type Impact = { transactions?: number; transfers?: number; goalReserves?: number }

/** What deleting touches, from the server's counts. */
function serverImpactText(i: Impact): string {
  const base = 'The wallet and its transaction history will be removed.'
  const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const parts: string[] = []
  if (i.transactions) {
    const t = noun(i.transactions, 'transaction', 'transactions')
    parts.push(i.transfers ? `${t} (${noun(i.transfers, 'transfer', 'transfers')} among them)` : t)
  }
  if (i.goalReserves) parts.push(noun(i.goalReserves, 'goal reservation', 'goal reservations'))
  return parts.length ? `${base} This also removes ${parts.join(' and ')}.` : base
}

/** What deleting removes, counted from the loaded rows ("at least" while more pages exist). */
function deleteImpactText(q: {
  data?: { pages: Array<{ items: Array<{ type?: string }> }> } | undefined
  hasNextPage?: boolean
  isPending: boolean
  isError: boolean
}): string {
  const base = 'The wallet and its transaction history will be removed.'
  if (q.isPending || q.isError || !q.data) return base
  const items = q.data.pages.flatMap((p) => p.items)
  if (items.length === 0) return base
  const transfers = items.filter((t) => t.type === 'TRANSFER').length
  const atLeast = q.hasNextPage ? 'at least ' : ''
  const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  const parts = [noun(items.length - transfers, 'transaction', 'transactions')]
  if (transfers > 0) parts.push(noun(transfers, 'transfer', 'transfers'))
  return `${base} This also removes ${atLeast}${parts.join(' and ')}.`
}

/** The server refuses a plain delete when the wallet has a balance or transactions; the dialog already said so. */
function needsForce(i: { transactions?: number; balance?: string } | null | undefined): boolean {
  return Boolean(i && ((i.transactions ?? 0) > 0 || (i.balance && /[1-9]/.test(i.balance))))
}
