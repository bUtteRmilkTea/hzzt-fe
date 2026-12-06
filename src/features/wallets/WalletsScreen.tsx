import { arrayMove } from '@dnd-kit/sortable'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage } from '@/shared/api/errors'
import { PieChart } from '@/shared/charts'
import { AddTile } from '@/shared/ui/AddTile'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { cn } from '@/shared/ui/cn'
import { EmptyState } from '@/shared/ui/EmptyState'
import { useLayout } from '@/shared/ui/layout'
import { Page } from '@/shared/ui/Page'
import { PageGrid, Panel } from '@/shared/ui/PageGrid'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Skeleton } from '@/shared/ui/Skeleton'
import { SortableItem, SortableList } from '@/shared/ui/SortableList'
import { STAGGER, staggerStyle } from '@/shared/ui/stagger'
import { useToast } from '@/shared/ui/Toast'
import { WalletCard } from '@/shared/ui/WalletCard'
import { WarningsStrip } from '@/shared/ui/WarningsStrip'
import { CreateWalletSheet } from './CreateWalletSheet'
import { prefsOf } from './display'
import {
  moveItem,
  useReorderWallets,
  useSharedInWallets,
  useWallets,
  type WalletDTO,
} from './hooks'
import { walletPieSlices } from './pie'
import { WalletStack } from './WalletStack'

/** Read-only cards for wallets another space's owner shared into this one, with my share of the balance. */
function SharedWalletsPanel({ spaceId }: { spaceId: string }) {
  const shared = useSharedInWallets(spaceId)
  if (shared.isPending || shared.isError || !shared.data || shared.data.length === 0) return null
  return (
    <section aria-labelledby="shared-wallets-heading" className="flex flex-col gap-3">
      <h2 id="shared-wallets-heading" className="text-lg font-medium">
        Shared with you
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-6 2xl:grid-cols-3">
        {shared.data.map((w) => (
          <Card key={w.id} className="flex flex-col gap-2" data-testid="shared-wallet-card">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-medium">
                <span aria-hidden>{w.icon ?? '💳'}</span>
                {w.name}
              </p>
              <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
                Shared
              </span>
            </div>
            <p className="text-2xl font-medium">
              <Amount value={w.myBalance ?? '0'} currency={w.currency ?? ''} />
            </p>
            <p className="text-sm text-label-secondary">
              Your share: {((w.myShareBps ?? 0) / 100).toFixed(2)}%
            </p>
          </Card>
        ))}
      </div>
    </section>
  )
}

function TotalCard({ value, currency }: { value: string; currency: string }) {
  return (
    <Card>
      <p className="text-sm text-label-secondary">Total balance</p>
      <p className="text-3xl font-medium lg:text-4xl" data-testid="wallets-total">
        <Amount animate value={value} currency={currency} />
      </p>
    </Card>
  )
}

/**
 * A sortable list of wallet cards: from 1024px a grid, below it the single column shown while
 * reordering. The whole card drags (no handle); the card itself is still a link.
 */
function WalletGrid({
  wallets,
  spaceId,
  renderAside,
  onReorder,
  layout,
  footer,
}: {
  wallets: readonly WalletDTO[]
  /** Rendered after the last wallet, outside the sortable ids: it is never dragged or dropped on. */
  footer?: React.ReactNode
  spaceId: string
  renderAside: (w: WalletDTO, i: number) => React.ReactNode
  onReorder: (from: number, to: number) => void
  layout: 'grid' | 'list'
}) {
  // Keep the dropped order locally and apply it in the same render as the drop. The server list
  // only updates a tick later (the mutation awaits before its optimistic write), and until then
  // the cards would spring back to their old places and then jump. When the list changes, for
  // example after a failed save is rolled back, the server order wins again.
  const [order, setOrder] = useState<string[]>(() => wallets.map((w) => w.id as string))
  useEffect(() => setOrder(wallets.map((w) => w.id as string)), [wallets])
  const byId = new Map(wallets.map((w) => [w.id as string, w]))
  const ordered = order.flatMap((id) => byId.get(id) ?? [])
  const shown = ordered.length === wallets.length ? ordered : wallets
  const reorder = (from: number, to: number) => {
    setOrder((o) => arrayMove(o, from, to))
    onReorder(from, to)
  }
  const card = (w: WalletDTO) => (
    <WalletCard
      name={w.name ?? ''}
      icon={w.icon ?? '💳'}
      balance={w.balance ?? '0'}
      currency={w.currency ?? ''}
      type={w.type ?? 'OTHER'}
      cardStyle={w.cardStyle}
      isFavorite={w.isFavorite}
      display={prefsOf(w)}
    />
  )
  return (
    <SortableList
      ids={shown.map((w) => w.id as string)}
      onReorder={reorder}
      layout={layout}
      renderOverlay={(id) => {
        const w = shown.find((x) => x.id === id)
        return w ? card(w) : null
      }}
      className={cn(
        'grid grid-cols-1 gap-4',
        layout === 'grid' && 'sm:grid-cols-2 lg:gap-6 2xl:grid-cols-3',
      )}
    >
      {shown.map((w, i) => (
        <SortableItem
          key={w.id}
          id={w.id as string}
          data-testid="wallet-grid-item"
          className={cn('flex min-w-0 flex-col gap-2', STAGGER)}
          style={staggerStyle(i)}
        >
          <Link
            to="/s/$spaceId/wallets/$id"
            params={{ spaceId, id: w.id as string }}
            draggable={false}
            className="card-interactive block rounded-lg [-webkit-user-drag:none]"
          >
            {/* The name is the card's own text, so it contains what is visible (WCAG 2.5.3). */}
            {card(w)}
            <span className="sr-only">, open wallet</span>
          </Link>
          {renderAside(w, i)}
        </SortableItem>
      ))}
      {footer}
    </SortableList>
  )
}

export function WalletsScreen() {
  const { space } = useSpace()
  const { isWide } = useLayout()
  const wallets = useWallets(space.id)
  const reorder = useReorderWallets(space.id)
  const toast = useToast()
  const [creating, setCreating] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const pieSlices = walletPieSlices(wallets.data, space.baseCurrency)

  const move = (index: number, to: number) => {
    const items = wallets.data?.items ?? []
    const ids = moveItem(items, index, to).map((w) => w.id as string)
    reorder.mutate(ids, { onError: (err) => toast.show(errorMessage(err), 'error') })
  }

  const moveButtons = (w: WalletDTO, i: number) => (
    <div className="flex gap-1">
      <Button
        variant="secondary"
        size="icon"
        aria-label={`Move ${w.name} up`}
        disabled={i === 0}
        onClick={() => move(i, i - 1)}
      >
        <ArrowUp aria-hidden className="size-5" />
      </Button>
      <Button
        variant="secondary"
        size="icon"
        aria-label={`Move ${w.name} down`}
        disabled={i === (wallets.data?.items.length ?? 0) - 1}
        onClick={() => move(i, i + 1)}
      >
        <ArrowDown aria-hidden className="size-5" />
      </Button>
    </div>
  )

  // Reorder mode (below 1024px): the buttons are always shown. From 1024px the grid is always
  // draggable, and the buttons stay for keyboard users: visible only while one has focus.
  const renderAside = (w: WalletDTO, i: number) => (reordering ? moveButtons(w, i) : null)
  const renderGridAside = (w: WalletDTO, i: number) => (
    <div className="sr-only focus-within:not-sr-only">{moveButtons(w, i)}</div>
  )

  // A blank, dashed wallet that is always the last one shown. It sits outside the sortable ids.
  const addTile = (
    <AddTile
      onClick={() => setCreating(true)}
      className="aspect-[1.7/1] min-h-0 flex-col gap-2 rounded-lg"
    >
      Add wallet
    </AddTile>
  )
  const addCard = <li className="min-w-0 list-none">{addTile}</li>

  return (
    <Page>
      <PageHeader title="Wallets" />

      {wallets.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-20" />
          <Skeleton className="aspect-[1.7/1] w-full" />
          <Skeleton className="aspect-[1.7/1] w-full" />
        </div>
      ) : wallets.isError ? (
        <EmptyState
          title="Couldn't load your wallets"
          description="Check your connection and try again."
          action={<Button onClick={() => void wallets.refetch()}>Try again</Button>}
        />
      ) : wallets.data.items.length === 0 ? (
        <>
          <TotalCard
            value={wallets.data.total.amount}
            currency={wallets.data.total.currency || space.baseCurrency}
          />
          <WarningsStrip warnings={wallets.data.total.warnings} />
          <EmptyState
            title="No wallets yet"
            description="Add a bank account, e-wallet or cash to start tracking."
            action={<Button onClick={() => setCreating(true)}>Add wallet</Button>}
          />
        </>
      ) : (
        <PageGrid>
          {/* Mobile order is total, wallets, share. From lg the total and share form a sticky right rail. */}
          <div className="min-w-0 lg:col-start-9 lg:col-span-4 lg:row-start-1 lg:self-start">
            <TotalCard
              value={wallets.data.total.amount}
              currency={wallets.data.total.currency || space.baseCurrency}
            />
            <WarningsStrip warnings={wallets.data.total.warnings} />
            {!isWide && wallets.data.items.length > 1 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setReordering((r) => !r)}>
                  {reordering ? 'Done' : 'Reorder'}
                </Button>
              </div>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-8 lg:row-span-2 lg:row-start-1 lg:gap-6">
            {isWide ? (
              <WalletGrid
                layout="grid"
                wallets={wallets.data.items}
                spaceId={space.id}
                renderAside={renderGridAside}
                onReorder={move}
                footer={addCard}
              />
            ) : reordering ? (
              <WalletGrid
                layout="list"
                wallets={wallets.data.items}
                spaceId={space.id}
                renderAside={renderAside}
                onReorder={move}
                footer={addCard}
              />
            ) : (
              <WalletStack
                wallets={wallets.data.items}
                spaceId={space.id}
                expanded={expanded}
                onExpandedChange={setExpanded}
                forceExpanded={reordering}
                renderAside={renderAside}
              />
            )}
            {isWide || reordering ? null : addTile}
          </div>
          <Panel
            span={4}
            aria-label="Balance share"
            className="lg:col-start-9 lg:row-start-2 lg:self-start"
          >
            <h2 className="mb-3 text-base font-semibold">Share of balance</h2>
            <PieChart
              donut
              draw
              slices={pieSlices}
              currency={wallets.data.total.currency || space.baseCurrency}
              label="Share of total balance per wallet"
              showAmounts={false}
            />
          </Panel>
        </PageGrid>
      )}

      <SharedWalletsPanel spaceId={space.id} />

      {creating ? <CreateWalletSheet onClose={() => setCreating(false)} /> : null}
    </Page>
  )
}
