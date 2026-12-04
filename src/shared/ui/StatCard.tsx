import type { ReactNode } from 'react'
import { cardClass } from './Card'
import { cn } from './cn'

interface StatCardProps {
  label: string
  /** The figure, usually an <Amount>. */
  value: ReactNode
  /** A small secondary line, e.g. a period or a source. */
  note?: ReactNode
  /** A change chip. Carry the sign or an arrow in it: colour is never the only cue. */
  delta?: ReactNode
  /** `hero` inverts the card. Use at most one per row. */
  variant?: 'default' | 'hero'
  className?: string
}

export function StatCard({
  label,
  value,
  note,
  delta,
  variant = 'default',
  className,
}: StatCardProps) {
  const hero = variant === 'hero'
  return (
    <div
      className={cn(
        cardClass,
        'flex flex-col gap-1',
        hero && 'bg-hero-bg text-hero-label shadow-none',
        className,
      )}
    >
      <p className={cn('text-sm', hero ? 'opacity-70' : 'text-label-secondary')}>{label}</p>
      <p className="text-xl font-medium tabular">{value}</p>
      {delta ? (
        <p
          className={cn(
            'mt-2 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
            hero ? 'bg-hero-label/15' : 'bg-surface-3',
          )}
        >
          {delta}
        </p>
      ) : null}
      {note ? (
        <p className={cn('text-sm', hero ? 'opacity-70' : 'text-label-secondary')}>{note}</p>
      ) : null}
    </div>
  )
}
