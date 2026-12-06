import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { useNetWorthRecap } from '@/shared/api/networth'
import { Amount } from '@/shared/ui/Amount'
import { cardClass } from '@/shared/ui/Card'
import { Collapsible } from '@/shared/ui/Collapsible'
import { cn } from '@/shared/ui/cn'
import { Skeleton } from '@/shared/ui/Skeleton'
import { changeTone, monthLabel, visibleComponents } from './recap'

const signed = (v: string) => (v.startsWith('-') ? v : `+${v}`)

const TONE_CLASS = {
  up: 'text-positive',
  down: 'text-negative',
  flat: 'text-label-secondary',
} as const

/** Net worth month by month: each month's last known value, its change, and what it was made of. */
export function RecapSection({ currency, cashOnly }: { currency: string; cashOnly: boolean }) {
  const { space } = useSpace()
  const recap = useNetWorthRecap(space.id)
  const [open, setOpen] = useState<string | null>(null)
  const months = recap.data?.months ?? []
  const cur = recap.data?.currency || currency

  return (
    <section
      aria-label="Monthly recap"
      data-testid="networth-recap"
      className={cn(cardClass, 'flex flex-col gap-2')}
    >
      {recap.isPending ? (
        <Skeleton className="h-24" />
      ) : recap.isError ? (
        <p className="text-sm text-label-secondary">Couldn't load the monthly recap.</p>
      ) : months.length <= 1 ? (
        <p className="py-4 text-center text-sm text-label-secondary" data-testid="recap-empty">
          Your recap fills in as months pass. Check back after the first month ends.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {months.map((m) => {
            const tone = changeTone(m)
            const expanded = open === m.month
            const panelId = `recap-${m.month}`
            return (
              <li key={m.month} data-testid={`recap-row-${m.month}`}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => setOpen(expanded ? null : m.month)}
                  className="flex w-full items-center gap-3 py-3 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium">
                      {monthLabel(m.month)}
                      {m.live ? (
                        <span className="ml-2 text-xs text-label-secondary">so far</span>
                      ) : null}
                    </span>
                    <span
                      className={cn('text-xs', tone ? TONE_CLASS[tone] : 'text-label-secondary')}
                    >
                      {m.changeAmount ? (
                        <>
                          <Amount value={m.changeAmount} currency={cur} signDisplay="always" />
                          {m.changePct ? ` (${signed(m.changePct)}%)` : null}
                        </>
                      ) : (
                        'First month'
                      )}
                    </span>
                  </span>
                  <span className="text-sm font-medium">
                    <Amount value={m.netWorth} currency={cur} />
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      'size-4 shrink-0 text-label-secondary transition-transform',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>
                <Collapsible open={expanded} id={panelId}>
                  <dl className="flex flex-col gap-1 pb-3 text-sm">
                    {visibleComponents(m, cashOnly).map((c) => (
                      <div key={c.key} className="flex justify-between gap-3">
                        <dt className="text-label-secondary">{c.label}</dt>
                        <dd>
                          <Amount value={m[c.key]} currency={cur} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Collapsible>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
