import { useState } from 'react'
import { errorMessage } from '@/shared/api/errors'
import { Amount } from '@/shared/ui/Amount'
import { Card } from '@/shared/ui/Card'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import { useDeleteValuation, useInvestmentValuations, type ValuationItem } from './valuations'

const signed = (v: string) => (v.startsWith('-') ? v : `+${v}`)

/** The recorded values of a mutual fund, newest first, each with its PnL since cost. */
export function ValuationHistory({ investmentId, quote }: { investmentId: string; quote: string }) {
  const toast = useToast()
  const valuations = useInvestmentValuations(investmentId)
  const remove = useDeleteValuation(investmentId)
  const [target, setTarget] = useState<ValuationItem | null>(null)
  const items = valuations.data?.items ?? []

  return (
    <Card className="flex flex-col gap-2" data-testid="valuation-history">
      <h2 className="text-sm font-semibold text-label-secondary">Recorded values</h2>
      {valuations.isPending ? (
        <Skeleton className="h-16" />
      ) : valuations.isError ? (
        <p className="text-sm text-label-secondary">Couldn't load the recorded values.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-label-secondary">
          Nothing recorded yet. Record your fund's PnL or NAV to follow it over time.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((v) => (
            <li
              key={v.id}
              className="flex items-center gap-3 py-2"
              data-testid={`valuation-${v.asOf}`}
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium">
                  {v.asOf}
                  {v.isLatest ? (
                    <span className="ml-2 text-xs text-label-secondary">latest</span>
                  ) : null}
                </span>
                <span className="text-xs text-label-secondary">
                  {v.entryMode === 'PNL' && v.pnlInput !== null ? 'PnL entered' : 'NAV entered'}
                  {v.note ? ` · ${v.note}` : ''}
                </span>
              </div>
              <div className="flex flex-col items-end text-sm">
                <Amount value={v.value} currency={quote} />
                <span className="text-xs">
                  <Amount value={v.pnl} currency={quote} tone="auto" signDisplay="always" />
                  {v.pnlPct !== null ? ` (${signed(v.pnlPct)}%)` : null}
                </span>
              </div>
              <button
                type="button"
                className="text-xs text-negative"
                aria-label={`Delete the value of ${v.asOf}`}
                onClick={() => setTarget(v)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(o) => !o && setTarget(null)}
        title="Delete this recorded value?"
        description={
          target?.isLatest
            ? 'The fund goes back to the previous recorded value, if there is one.'
            : 'Only the history entry is removed.'
        }
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() =>
          target &&
          remove.mutate(target.id, {
            onSuccess: () => {
              setTarget(null)
              toast.show('Value deleted', 'success')
            },
            onError: (e) => {
              setTarget(null)
              toast.show(errorMessage(e), 'error')
            },
          })
        }
      />
    </Card>
  )
}
