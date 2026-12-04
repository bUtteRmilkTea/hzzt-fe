import { format, parseISO } from 'date-fns'
import { ArrowLeftRight } from 'lucide-react'
import type { components } from '@/shared/api/schema'
import { categoryNameLabel, systemText, useLanguage } from '@/shared/i18n'
import { Amount } from './Amount'
import { cn } from './cn'

export type TransactionDTO = components['schemas']['transactions.TransactionDTO']

const TYPE_LABEL: Record<string, string> = {
  INCOME: 'Income',
  EXPENSE: 'Expense',
  TRANSFER: 'Transfer',
  ADJUSTMENT: 'Adjustment',
  OPENING_BALANCE: 'Opening balance',
}

/** Display title: the user's title, else the category, else the type. */
export function transactionTitle(t: TransactionDTO): string {
  if (t.systemKey) return systemText(t) || TYPE_LABEL[t.type ?? ''] || 'Transaction'
  return t.title || categoryNameLabel(t.category?.name) || TYPE_LABEL[t.type ?? ''] || 'Transaction'
}

/** A list row's title: a transfer uses its description (the note) before the generic word. */
function rowTitle(t: TransactionDTO): string {
  if (t.type === 'TRANSFER' && !t.title && !t.systemKey) return t.note || 'Moved between wallets'
  return transactionTitle(t)
}

/** Signed amount for display: outflows are negative. */
export function signedAmount(t: TransactionDTO): string {
  const amount = t.amount ?? '0'
  // A transfer moves money between your own wallets: no sign, no direction.
  if (t.type === 'TRANSFER') return amount.replace(/^-/, '')
  return t.direction === 'OUT' && !amount.startsWith('-') ? `-${amount}` : amount
}

/** Outflows are always red, income green, transfers and adjustments neutral. */
export function amountTone(t: TransactionDTO): 'auto' | 'expense' | 'neutral' {
  if (t.type === 'EXPENSE') return 'expense'
  if (t.type === 'INCOME') return 'auto'
  return 'neutral'
}

/** The detail behind the "Split" chip: "You 700 IDR, Alex 300 IDR". Kept out of the row itself. */
function splitsTitle(
  splits: NonNullable<TransactionDTO['splits']>,
  currency: string,
): string | null {
  if (!splits.length) return null
  return splits
    .map((s) => `${s.displayName ?? 'Someone'} ${s.amount ?? '0'} ${currency}`.trim())
    .join(', ')
}

export function TransactionRow({
  transaction: t,
  pending,
  showWallet,
  dense,
}: {
  transaction: TransactionDTO
  /** An optimistic row that the server has not confirmed yet. */
  pending?: boolean
  /** Show the wallet as its own column from 1024px (History). */
  showWallet?: boolean
  /** A tighter row (48px) for long lists such as History. */
  dense?: boolean
}) {
  useLanguage() // re-render when the language changes
  // Prefer the primary wallet's split; a transfer whose destination wallet is the shared one
  // only has toWalletSplits. Context-free here, so this shows whichever side is shared.
  const splits = t.splits ?? t.toWalletSplits
  const splitTitle = splits ? splitsTitle(splits, t.currency ?? '') : null
  const isTransfer = t.type === 'TRANSFER'
  const time = !pending && t.occurredAt ? format(parseISO(t.occurredAt), 'HH:mm') : null
  // The wallet sits under the title so each row reads as one unit; a transfer shows from → to.
  const place = isTransfer
    ? [t.wallet?.name, t.toWallet?.name].filter(Boolean).join(' → ')
    : (t.wallet?.name ?? '')
  return (
    <div
      data-pending={pending || undefined}
      className={cn(
        'flex items-center gap-4',
        dense ? 'h-16 py-1' : 'h-16 py-2',
        pending && 'opacity-60',
      )}
    >
      <span
        aria-hidden
        style={t.category?.color ? { backgroundColor: t.category.color } : undefined}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full',
          dense ? 'size-11 text-xl' : 'size-10 text-lg',
          !t.category?.color && 'bg-surface-3',
        )}
      >
        {t.type === 'TRANSFER' ? (
          <ArrowLeftRight aria-hidden className="size-4" />
        ) : (
          (t.category?.icon ?? '💱')
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('truncate font-medium', dense && 'text-base')}>{rowTitle(t)}</p>
        <p className="truncate text-sm text-label-secondary" data-testid="row-sub">
          {pending ? (
            'Saving…'
          ) : showWallet ? (
            <>
              {isTransfer ? <span className="sr-only">Moved between wallets: </span> : null}
              <span data-testid="row-wallet">{place}</span>
              {time ? `${place ? ' · ' : ''}${time}` : ''}
            </>
          ) : (
            <>
              {isTransfer ? 'Moved between wallets' : (TYPE_LABEL[t.type ?? ''] ?? t.type)}
              {time ? ` · ${time}` : ''}
            </>
          )}
        </p>
        {splitTitle ? (
          <p className="text-xs text-label-tertiary" data-testid="row-splits" title={splitTitle}>
            <span className="rounded-full bg-surface-3 px-2 py-0.5">
              Shared · split {splits?.length} ways
            </span>
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <Amount
          value={signedAmount(t)}
          currency={t.currency ?? ''}
          tone={amountTone(t)}
          {...(t.type === 'ADJUSTMENT' ? { signDisplay: 'always' as const } : {})}
          className={cn('font-semibold', dense && 'text-base')}
        />
        {showWallet && t.currency ? (
          <span className="text-xs text-label-tertiary" data-testid="row-currency">
            {t.currency}
          </span>
        ) : null}
      </div>
    </div>
  )
}

const isZero = (v: string | undefined) => v === undefined || /^-?0+(\.0+)?$/.test(v)

interface DayGroupHeaderProps {
  /** `YYYY-MM-DD` */
  date: string
  /** The day's totals from the daily summary, in `currency`. */
  income?: string
  expense?: string
  currency?: string
  sticky?: boolean
  /** Heading level: 2 under a page title, 3 under a section heading. */
  level?: 2 | 3
  className?: string
}

/** "Mon, 3 Nov" heading for a day's transactions, with the day's money in and out. */
export function DayGroupHeader({
  date,
  income,
  expense,
  currency,
  sticky = true,
  level = 3,
  className,
}: DayGroupHeaderProps) {
  const Heading = level === 2 ? 'h2' : 'h3'
  const hasTotals = Boolean(currency) && (income !== undefined || expense !== undefined)
  return (
    <div
      className={cn(
        'flex h-11 items-center justify-between bg-bg text-sm',
        sticky && 'sticky top-14',
        className,
      )}
    >
      <Heading className="font-semibold text-label-secondary">
        {format(parseISO(`${date}T12:00:00`), 'EEE, d MMM')}
      </Heading>
      {hasTotals ? (
        <p className="flex gap-4 text-label-secondary">
          <span>
            In{' '}
            <Amount
              value={income ?? '0'}
              currency={currency ?? ''}
              className={isZero(income) ? 'text-label-tertiary' : 'text-positive'}
            />
          </span>
          <span>
            Out{' '}
            <Amount
              value={expense ?? '0'}
              currency={currency ?? ''}
              className={isZero(expense) ? 'text-label-tertiary' : 'text-negative'}
            />
          </span>
        </p>
      ) : null}
    </div>
  )
}
