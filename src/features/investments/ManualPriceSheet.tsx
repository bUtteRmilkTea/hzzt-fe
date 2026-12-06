import { useState } from 'react'
import { errorMessage } from '@/shared/api/errors'
import { parseInput } from '@/shared/money'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { SheetShell } from '@/shared/ui/SheetShell'
import { useToast } from '@/shared/ui/Toast'
import { useSetManualPrice } from './hooks'

/** Type today's price of a holding by hand (for example when the end-of-day price is stale). */
export function ManualPriceSheet({
  id,
  name,
  currency,
  current,
  onClose,
}: {
  id: string
  name: string
  currency: string
  current: string
  onClose: () => void
}) {
  const set = useSetManualPrice(id)
  const toast = useToast()
  const [price, setPrice] = useState(current)
  const [error, setError] = useState<string | null>(null)
  const normalised = parseInput(price, currency) ?? price
  const valid = normalised !== '' && Number(normalised) > 0

  const save = () => {
    setError(null)
    set.mutate(normalised, {
      onSuccess: () => {
        toast.show('Price updated', 'success')
        onClose()
      },
      onError: (e) => setError(errorMessage(e)),
    })
  }

  return (
    <SheetShell
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Set the price of ${name}`}
      description="The value uses this price until you switch back to the market price."
      footer={
        <div className="flex flex-col gap-2">
          <Button block disabled={set.isPending || !valid} onClick={save}>
            {set.isPending ? 'Saving…' : 'Save price'}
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
        <Field label={`Price per share (${currency})`}>
          <MoneyInput value={price} onChange={setPrice} currency={currency} />
        </Field>
      </div>
    </SheetShell>
  )
}
