import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage, toAppError } from '@/shared/api/errors'
import { Amount } from '@/shared/ui/Amount'
import { Card } from '@/shared/ui/Card'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import { type AssetTx, useAssetTransactions, useDeleteAssetTransaction } from './transactions'

/** The purchases and sales of a fixed asset, newest first. The newest one can be undone. */
export function AssetTransactions({ assetId, currency }: { assetId: string; currency: string }) {
  const { space } = useSpace()
  const toast = useToast()
  const txs = useAssetTransactions(space.id, assetId)
  const remove = useDeleteAssetTransaction(space.id, assetId)
  const [target, setTarget] = useState<AssetTx | null>(null)
  const items = txs.data ?? []

  return (
    <Card className="flex flex-col gap-2" data-testid="asset-transactions">
      <h2 className="text-sm font-semibold text-label-secondary">Purchases and sales</h2>
      {txs.isPending ? (
        <Skeleton className="h-16" />
      ) : txs.isError ? (
        <p className="text-sm text-label-secondary">Couldn't load the purchases and sales.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-label-secondary">
          Nothing yet. Record a purchase or a sale to track what you paid and what you gained.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-3 py-2"
              data-testid={`asset-tx-${t.id}`}
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium">
                  {t.kind === 'BUY' ? 'Purchase' : 'Sale'}
                </span>
                <span className="text-xs text-label-secondary">
                  {t.occurredOn}
                  {t.note ? ` · ${t.note}` : ''}
                </span>
              </div>
              <div className="flex flex-col items-end text-sm">
                <Amount value={t.amount} currency={currency} />
                {t.realizedGain !== null ? (
                  <span className="text-xs">
                    <Amount
                      value={t.realizedGain}
                      currency={currency}
                      tone="auto"
                      signDisplay="always"
                    />{' '}
                    gain
                  </span>
                ) : null}
              </div>
              {t.canDelete ? (
                <button
                  type="button"
                  className="text-xs text-negative"
                  aria-label={`Delete the ${t.kind === 'BUY' ? 'purchase' : 'sale'} of ${t.occurredOn}`}
                  onClick={() => setTarget(t)}
                >
                  Delete
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`Delete this ${target?.kind === 'BUY' ? 'purchase' : 'sale'}?`}
        description="The value and the cost of the asset go back as they were before it."
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() =>
          target &&
          remove.mutate(target.id, {
            onSuccess: () => {
              setTarget(null)
              toast.show('Deleted', 'success')
            },
            onError: (e) => {
              setTarget(null)
              toast.show(
                toAppError(e).code === 'VALUE_CHANGED_SINCE'
                  ? 'The value changed since. It was refreshed.'
                  : errorMessage(e),
                'error',
              )
              void txs.refetch()
            },
          })
        }
      />
    </Card>
  )
}
