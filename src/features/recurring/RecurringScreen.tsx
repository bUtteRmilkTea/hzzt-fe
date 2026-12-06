import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage } from '@/shared/api/errors'
import { parseInput } from '@/shared/money'
import { AddTile } from '@/shared/ui/AddTile'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { cardClass, cardInteractive } from '@/shared/ui/Card'
import { cn } from '@/shared/ui/cn'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Field } from '@/shared/ui/Field'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SheetShell } from '@/shared/ui/SheetShell'
import { Skeleton } from '@/shared/ui/Skeleton'
import { STAGGER, staggerStyle } from '@/shared/ui/stagger'
import { useToast } from '@/shared/ui/Toast'
import { type PlanDTO, useConfirmPlan, usePlans, useSkipPlan } from './hooks'
import { scheduleLabel, shortDate } from './labels'

const GRID = 'grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-4'

function PlanAmount({ plan: p }: { plan: PlanDTO }) {
  return (
    <Amount
      value={p.amount ?? '0'}
      currency={p.walletCurrency ?? ''}
      tone={p.kind === 'EXPENSE' ? 'expense' : 'auto'}
      signDisplay="never"
      className="font-semibold"
    />
  )
}

function PlanInfo({ plan: p }: { plan: PlanDTO }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex items-center gap-2 truncate font-medium">
        <span aria-hidden>{p.kind === 'INCOME' ? '💰' : '🧾'}</span> {p.name}
      </p>
      <p className="text-sm text-label-secondary">
        <PlanAmount plan={p} /> · {scheduleLabel(p)}
      </p>
      <p className="truncate text-sm text-label-secondary">
        {p.kind === 'INCOME' ? 'Into' : 'From'} {p.walletIcon} {p.walletName}
        {p.walletDeleted ? ' (deleted)' : ''}
        {p.categoryName ? ` · ${p.categoryName}` : ''}
      </p>
    </div>
  )
}

function ConfirmSheet({
  plan: p,
  spaceId,
  onClose,
}: {
  plan: PlanDTO
  spaceId: string
  onClose: () => void
}) {
  const confirm = useConfirmPlan(spaceId)
  const toast = useToast()
  const currency = p.walletCurrency ?? ''
  const [amount, setAmount] = useState(p.amount ?? '')
  const [error, setError] = useState<string | null>(null)
  const normalised = parseInput(amount, currency) ?? amount
  const incomeOrExpense = p.kind === 'INCOME' ? 'Receive' : 'Pay'

  const submit = () => {
    setError(null)
    confirm.mutate(
      {
        id: p.id as string,
        ...(normalised && normalised !== p.amount ? { amount: normalised } : {}),
      },
      {
        onSuccess: () => {
          toast.show(p.kind === 'INCOME' ? 'Income recorded' : 'Expense recorded', 'success')
          onClose()
        },
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  return (
    <SheetShell
      open
      onOpenChange={(o) => !o && onClose()}
      title={`${incomeOrExpense} ${p.name}`}
      description={`Due ${shortDate(p.nextDueDate ?? '')}. ${p.kind === 'INCOME' ? 'Into' : 'From'} ${p.walletName}.`}
      footer={
        <div className="flex flex-col gap-2">
          <Button block disabled={confirm.isPending || !normalised} onClick={submit}>
            {confirm.isPending ? 'Recording…' : `${incomeOrExpense} now`}
          </Button>
          <Button variant="ghost" block onClick={onClose}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        ) : null}
        <Field label={`Amount (${currency})`}>
          <MoneyInput value={amount} onChange={setAmount} currency={currency} />
        </Field>
        <p className="text-sm text-label-tertiary">
          Change the amount if it differs this time. The plan keeps its usual amount.
        </p>
      </div>
    </SheetShell>
  )
}

function DueCard({ plan: p, spaceId }: { plan: PlanDTO; spaceId: string }) {
  const skip = useSkipPlan(spaceId)
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  return (
    <div className={cn(cardClass, 'flex flex-col gap-3 border-accent')}>
      <div className="flex items-start gap-3">
        <PlanInfo plan={p} />
      </div>
      <p className="text-sm font-medium text-accent">Due {shortDate(p.nextDueDate ?? '')}</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setConfirming(true)}>
          {p.kind === 'INCOME' ? 'Receive' : 'Pay'}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={skip.isPending}
          onClick={() =>
            skip.mutate(p.id as string, {
              onSuccess: () => toast.show('Skipped this one', 'success'),
              onError: () => toast.show("Couldn't skip it", 'error'),
            })
          }
        >
          Skip
        </Button>
        <Button size="sm" variant="ghost" asChild>
          <Link to="/s/$spaceId/recurring/$id" params={{ spaceId, id: p.id as string }}>
            Edit
          </Link>
        </Button>
      </div>
      {confirming ? (
        <ConfirmSheet plan={p} spaceId={spaceId} onClose={() => setConfirming(false)} />
      ) : null}
    </div>
  )
}

function PlanCard({ plan: p, spaceId }: { plan: PlanDTO; spaceId: string }) {
  return (
    <Link
      to="/s/$spaceId/recurring/$id"
      params={{ spaceId, id: p.id as string }}
      className={cn(cardClass, cardInteractive, 'flex flex-col gap-2')}
    >
      <PlanInfo plan={p} />
      <p className="text-sm text-label-secondary">
        {p.status === 'ENDED'
          ? 'Ended'
          : p.status === 'PAUSED'
            ? 'Paused'
            : `Next ${shortDate(p.nextDueDate ?? '')}`}
      </p>
    </Link>
  )
}

function Section({
  title,
  children,
  count,
}: {
  title: string
  count: number
  children: React.ReactNode
}) {
  if (count === 0) return null
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold tracking-wide text-label-secondary uppercase">
        {title} ({count})
      </h2>
      {children}
    </section>
  )
}

export function RecurringScreen() {
  const { space } = useSpace()
  const plans = usePlans(space.id)
  const items = plans.data?.items ?? []
  const due = items.filter((p) => p.isDue)
  const upcoming = items.filter((p) => !p.isDue && p.status === 'ACTIVE')
  const paused = items.filter((p) => p.status === 'PAUSED')
  const ended = items.filter((p) => p.status === 'ENDED')
  // A blank, dashed plan card that follows the last card, in the same grid: beside it, or first in
  // the next row when that row is full. It goes in the last section that has any plans.
  const lastSection = ended.length
    ? 'ended'
    : paused.length
      ? 'paused'
      : upcoming.length
        ? 'upcoming'
        : 'due'
  const addTile = (key: string) =>
    lastSection === key ? (
      <li className="max-w-xl">
        <AddTile asChild className="h-full min-h-28 flex-col rounded-lg">
          <Link to="/s/$spaceId/recurring/new" params={{ spaceId: space.id }}>
            <Plus aria-hidden className="size-5" />
            Add plan
          </Link>
        </AddTile>
      </li>
    ) : null

  return (
    <Page>
      <PageHeader title="Recurring" />
      {plans.isPending ? (
        <div className={GRID} aria-busy="true">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : plans.isError ? (
        <EmptyState
          title="Couldn't load your plans"
          action={<Button onClick={() => void plans.refetch()}>Try again</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No recurring plans yet"
          description="Plan your salary or a bill once. When it's due you confirm it and it lands in the wallet you chose."
          action={
            <Button asChild>
              <Link to="/s/$spaceId/recurring/new" params={{ spaceId: space.id }}>
                Add plan
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <Section title="Due now" count={due.length}>
            <ul className={GRID} data-testid="recurring-due">
              {due.map((p, i) => (
                <li key={p.id} className={cn(STAGGER, 'max-w-xl')} style={staggerStyle(i)}>
                  <DueCard plan={p} spaceId={space.id} />
                </li>
              ))}
              {addTile('due')}
            </ul>
          </Section>
          <Section title="Scheduled" count={upcoming.length}>
            <ul className={GRID}>
              {upcoming.map((p) => (
                <li key={p.id} className="max-w-xl">
                  <PlanCard plan={p} spaceId={space.id} />
                </li>
              ))}
              {addTile('upcoming')}
            </ul>
          </Section>
          <Section title="Paused" count={paused.length}>
            <ul className={GRID}>
              {paused.map((p) => (
                <li key={p.id} className="max-w-xl">
                  <PlanCard plan={p} spaceId={space.id} />
                </li>
              ))}
              {addTile('paused')}
            </ul>
          </Section>
          <Section title="Ended" count={ended.length}>
            <ul className={GRID}>
              {ended.map((p) => (
                <li key={p.id} className="max-w-xl">
                  <PlanCard plan={p} spaceId={space.id} />
                </li>
              ))}
              {addTile('ended')}
            </ul>
          </Section>
        </>
      )}
    </Page>
  )
}
