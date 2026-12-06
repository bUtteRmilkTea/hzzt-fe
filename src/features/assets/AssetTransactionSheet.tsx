import { format } from 'date-fns'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage } from '@/shared/api/errors'
import { parseInput } from '@/shared/money'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { SheetShell } from '@/shared/ui/SheetShell'
import { useToast } from '@/shared/ui/Toast'
import type { AssetDTO } from './hooks'
import {
  buildTxBody,
  salePreview,
  type TxKind,
  txProblem,
  useAddAssetTransaction,
} from './transactions'

const KINDS = [
  { value: 'BUY', label: 'Purchase' },
  { value: 'SELL', label: 'Sale' },
] as const

/**
 * Record buying more of a fixed asset, or selling all or part of it. No wallet moves: it only changes the
 * asset's value and cost, so what you paid or received is typed here, not taken from a wallet.
 */
export function AssetTransactionSheet({
  asset,
  initialKind = 'BUY',
  onClose,
}: {
  asset: AssetDTO
  initialKind?: TxKind
  onClose: () => void
}) {
  const { space } = useSpace()
  const toast = useToast()
  const add = useAddAssetTransaction(space.id, asset.id as string)
  const currency = asset.currency ?? ''
  const value = asset.currentValue ?? '0'
  const today = format(new Date(), 'yyyy-MM-dd')
  const [kind, setKind] = useState<TxKind>(initialKind)
  const [occurredOn, setOccurredOn] = useState(today)
  const [amount, setAmount] = useState('')
  const [valueSold, setValueSold] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const input = { kind, occurredOn, amount, valueSold, note }
  const problem = txProblem(input, currency, value)
  const body = buildTxBody(input, currency, value)
  const preview =
    kind === 'SELL' && body?.valueSold
      ? salePreview(asset.costBasis ?? '0', value, body.valueSold, body.amount)
      : null

  const save = () => {
    if (!body) return
    setError(null)
    add.mutate(body, {
      onSuccess: () => {
        toast.show(kind === 'BUY' ? 'Purchase recorded' : 'Sale recorded', 'success')
        onClose()
      },
      onError: (e) => setError(errorMessage(e)),
    })
  }

  return (
    <SheetShell
      open
      onOpenChange={(o) => !o && onClose()}
      title={kind === 'BUY' ? 'Record a purchase' : 'Record a sale'}
      description={`${asset.name ?? ''}. No wallet is changed.`}
      footer={
        <div className="flex flex-col gap-2">
          <Button block disabled={add.isPending || problem !== null} onClick={save}>
            {add.isPending ? 'Saving…' : 'Save'}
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
        <SegmentedControl
          aria-label="Purchase or sale"
          value={kind}
          onValueChange={setKind}
          options={KINDS}
        />
        <Field label="Date">
          <Input
            type="date"
            value={occurredOn}
            max={today}
            onChange={(e) => setOccurredOn(e.target.value)}
          />
        </Field>
        <Field label={`${kind === 'BUY' ? 'Amount paid' : 'Amount received'} (${currency})`}>
          <MoneyInput mode="numeric" value={amount} onChange={setAmount} currency={currency} />
        </Field>
        {kind === 'SELL' ? (
          <>
            <Field
              label={`Value sold (${currency})`}
              hint="The part of its current value that you sold: all of it for a full sale."
            >
              <MoneyInput
                mode="numeric"
                value={valueSold}
                onChange={setValueSold}
                currency={currency}
              />
            </Field>
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => setValueSold(parseInput(value, currency) ?? value)}
            >
              Sell all (<Amount value={value} currency={currency} />)
            </Button>
            {preview ? (
              <p className="text-sm text-label-secondary" data-testid="sale-preview">
                {Number(preview.gain) >= 0 ? 'Gain' : 'Loss'} of about{' '}
                <Amount value={preview.gain} currency={currency} tone="auto" signDisplay="always" />
              </p>
            ) : null}
          </>
        ) : null}
        <Field label="Note (optional)">
          <Input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </SheetShell>
  )
}
