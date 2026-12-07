import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { toMoneyString } from '@/shared/money'
import { AddTile } from '@/shared/ui/AddTile'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { cardClass, cardInteractive } from '@/shared/ui/Card'
import { cn } from '@/shared/ui/cn'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Skeleton } from '@/shared/ui/Skeleton'
import { Switch } from '@/shared/ui/Switch'
import { WarningsStrip } from '@/shared/ui/WarningsStrip'
import { useOwed } from './hooks'

/** Money owed to you, with a paid/unpaid filter and a filter by the wallet it was lent from. */
export function OwedScreen() {
  const { space } = useSpace()
  const [showPaid, setShowPaid] = useState(false)
  const list = useOwed(space.id, showPaid ? 'ALL' : 'UNPAID', '')

  return (
    <Page>
      <PageHeader title="Money owed to you" />
      <label
        htmlFor="show-paid"
        className="mb-4 flex items-center justify-end gap-2 text-sm text-label-secondary"
      >
        Show paid
        <Switch
          id="show-paid"
          checked={showPaid}
          onCheckedChange={setShowPaid}
          aria-label="Show paid"
        />
      </label>

      {list.isPending ? (
        <Skeleton className="h-24" />
      ) : list.isError ? (
        <EmptyState
          title="Couldn't load money owed"
          action={<Button onClick={() => void list.refetch()}>Try again</Button>}
        />
      ) : (
        <>
          <WarningsStrip warnings={list.data.total.warnings} />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {list.data.items
              .filter((a) => showPaid || Number(a.currentValue) !== 0)
              .map((a) => {
                const paid = Number(a.currentValue) === 0
                return (
                  <li key={a.id}>
                    <Link
                      to="/s/$spaceId/assets/$id"
                      params={{ spaceId: space.id, id: a.id as string }}
                      className={cn(cardClass, cardInteractive, 'flex h-full flex-col gap-2')}
                    >
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="text-2xl">
                          {a.icon}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                      </span>
                      <Amount
                        value={toMoneyString(a.currentValue)}
                        currency={a.currency ?? ''}
                        className="text-xl font-semibold"
                      />
                      <span className="truncate text-sm text-label-secondary">
                        {a.counterpartyName ? `${a.counterpartyName} · ` : ''}
                        {a.lentFrom
                          ? `From ${a.lentFrom.icon} ${a.lentFrom.name}`
                          : 'Wallet unknown'}
                      </span>
                      <span
                        className={cn('text-xs', paid ? 'text-positive' : 'text-label-secondary')}
                      >
                        {paid ? 'Paid' : 'Unpaid'}
                      </span>
                    </Link>
                  </li>
                )
              })}
            <li>
              <AddTile asChild className="h-full min-h-32">
                <Link
                  to="/s/$spaceId/assets/new"
                  params={{ spaceId: space.id }}
                  search={{ kind: 'RECEIVABLE' }}
                >
                  <Plus aria-hidden className="size-5" />
                  Add money owed
                </Link>
              </AddTile>
            </li>
          </ul>
        </>
      )}
    </Page>
  )
}
