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

/** "You 700 · Alex 300" from a transaction's splits (P20): who it was attributed to, and how much. */
function splitsLine(
  splits: NonNullable<TransactionDTO['splits']>,
  currency: string,
): string | null {
  if (!splits.length) return null
  return splits
    .map((s) => `${s.displayName ?? 'Someone'} ${s.amount ?? '0'} ${currency}`.trim())
    .join(' · ')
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
  const splitText = splits ? splitsLine(splits, t.currency ?? '') : null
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
        <p className={cn('truncate font-medium', dense && 'text-base')}>{transactionTitle(t)}</p>
        <p className="truncate text-sm text-label-secondary">
          {pending ? 'Saving…' : (TYPE_LABEL[t.type ?? ''] ?? t.type)}
          {!pending && t.occurredAt ? ` · ${format(parseISO(t.occurredAt), 'HH:mm')}` : ''}
        </p>
        {splitText ? (
          <p className="truncate text-xs text-label-tertiary" data-testid="row-splits">
            {splitText}
          </p>
        ) : null}
      </div>
      {showWallet && t.wallet?.name ? (
        <p
          data-testid="row-wallet"
          className="hidden w-44 shrink-0 truncate text-base text-label-secondary lg:block"
        >
          {t.wallet.name}
        </p>
      ) : null}
      <Amount
        value={signedAmount(t)}
        currency={t.currency ?? ''}
        tone={amountTone(t)}
        {...(t.type === 'ADJUSTMENT' ? { signDisplay: 'always' as const } : {})}
        className={cn('font-semibold', dense && 'text-base')}
      />
    </div>
  )
}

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
  const hasTotals = currency && (income !== undefined || expense !== undefined)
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
        <p className="flex gap-3 text-label-secondary">
          {income !== undefined && income !== '0' ? (
            <span>
              In <Amount value={income} currency={currency} className="text-positive" />
            </span>
          ) : null}
          {expense !== undefined && expense !== '0' ? (
            <span>
              Out <Amount value={expense} currency={currency} className="text-negative" />
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
