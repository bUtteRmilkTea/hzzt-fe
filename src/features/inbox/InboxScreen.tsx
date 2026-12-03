import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Skeleton } from '@/shared/ui/Skeleton'
import { type InboxItem, useInbox } from './hooks'
import { InvitationDialog } from './InvitationDialog'

function Row({ item, onOpen }: { item: InboxItem; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-16 w-full items-center gap-4 rounded-xl px-3 text-left transition-colors duration-150 hover:bg-surface-2 active:scale-[0.99]"
      >
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xl"
        >
          {item.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{item.title}</span>
          <span className="block truncate text-sm text-label-secondary">
            From {item.ownerName} · {item.kindLine} · your share {item.sharePct}%
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-label-tertiary" />
      </button>
    </li>
  )
}

function Section({
  title,
  empty,
  items,
  state,
  onOpen,
}: {
  title: string
  empty: string
  items: InboxItem[]
  state: { isPending: boolean; isError: boolean; refetch: () => unknown }
  onOpen: (i: InboxItem) => void
}) {
  return (
    <Card aria-label={title} role="region" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between px-3 pt-1">
        <h2 className="text-lg font-medium">{title}</h2>
        {items.length > 0 ? (
          <span className="text-sm text-label-secondary tabular">{items.length} waiting</span>
        ) : null}
      </div>
      {state.isPending ? (
        <Skeleton className="h-16" />
      ) : state.isError ? (
        <div className="flex flex-col items-start gap-3 px-3 py-4">
          <p className="text-sm text-label-secondary">Couldn't load these invitations.</p>
          <Button size="sm" variant="secondary" onClick={() => void state.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="px-3 py-6 text-sm text-label-secondary">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((i) => (
            <Row key={i.key} item={i} onOpen={() => onOpen(i)} />
          ))}
        </ul>
      )}
    </Card>
  )
}

/**
 * Every invitation to share something, in two panels: wallets and investments. Side by side from
 * 1024px so neither hides the other, stacked on a phone. Opening one shows its detail and the
 * choice to join or decline.
 */
export function InboxScreen() {
  const inbox = useInbox()
  const [open, setOpen] = useState<InboxItem | null>(null)

  return (
    <Page>
      <PageHeader title="Inbox" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <Section
          title="Wallets"
          empty="When someone shares a wallet with you, it shows up here."
          items={inbox.wallets}
          state={inbox.walletsState}
          onOpen={setOpen}
        />
        {inbox.investing ? (
          <Section
            title="Investments"
            empty="When someone shares an investment or an investment account with you, it shows up here."
            items={inbox.investments}
            state={inbox.investmentsState}
            onOpen={setOpen}
          />
        ) : null}
      </div>
      <InvitationDialog item={open} onClose={() => setOpen(null)} />
    </Page>
  )
}
