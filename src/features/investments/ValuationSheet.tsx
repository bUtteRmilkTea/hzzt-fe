import { format } from 'date-fns'
import { useState } from 'react'
import { errorMessage } from '@/shared/api/errors'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { SheetShell } from '@/shared/ui/SheetShell'
import { useToast } from '@/shared/ui/Toast'
import { buildBody, type EntryMode, pnlPreview, signedPnl } from './valuationEntry'
import { useAddValuation } from './valuations'

const MODES = [
  { value: 'PNL', label: 'Total PnL' },
  { value: 'NAV', label: 'NAV per unit' },
] as const

const SIDES = [
  { value: 'profit', label: 'Profit' },
  { value: 'loss', label: 'Loss' },
] as const

/**
 * Record what a mutual fund is worth on a date, by hand: either its total profit or loss (the usual number
 * a fund app shows) or its NAV per unit. The server turns a PnL into value and NAV.
 */
export function ValuationSheet({
  id,
  name,
  currency,
  costBasis,
  onClose,
}: {
  id: string
  name: string
  currency: string
  /** The cost of the position now, for the preview only. */
  costBasis: string
  onClose: () => void
}) {
  const add = useAddValuation(id)
  const toast = useToast()
  const [mode, setMode] = useState<EntryMode>('PNL')
  const [asOf, setAsOf] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [nav, setNav] = useState('')
  const [pnl, setPnl] = useState('')
  const [loss, setLoss] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const body = buildBody({ asOf, mode, nav, pnl, loss, note }, currency)
  const signed = mode === 'PNL' ? signedPnl(pnl, loss, currency) : null
  const preview = signed !== null ? pnlPreview(costBasis, signed) : null

  const save = () => {
    if (!body) return
    setError(null)
    add.mutate(body, {
      onSuccess: () => {
        toast.show('Value recorded', 'success')
        onClose()
      },
      onError: (e) => setError(errorMessage(e)),
    })
  }

  return (
    <SheetShell
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Record the value of ${name}`}
      description="Enter what the fund shows on a date. Recording the same date again replaces it."
      footer={
        <div className="flex flex-col gap-2">
          <Button block disabled={add.isPending || !body} onClick={save}>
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
          aria-label="What you enter"
          value={mode}
          onValueChange={setMode}
          options={MODES}
        />
        <Field label="Date">
          <Input
            type="date"
            value={asOf}
            max={format(new Date(), 'yyyy-MM-dd')}
            onChange={(e) => setAsOf(e.target.value)}
          />
        </Field>
        {mode === 'PNL' ? (
          <>
            <SegmentedControl
              aria-label="Profit or loss"
              value={loss ? 'loss' : 'profit'}
              onValueChange={(v) => setLoss(v === 'loss')}
              options={SIDES}
            />
            <Field label={`${loss ? 'Loss' : 'Profit'} (${currency})`}>
              <MoneyInput mode="numeric" value={pnl} onChange={setPnl} currency={currency} />
            </Field>
            {preview ? (
              <p className="text-sm text-label-secondary" data-testid="pnl-preview">
                Value will be about <Amount value={preview.value} currency={currency} />
                {preview.pct !== null
                  ? ` (${preview.pct.startsWith('-') ? '' : '+'}${preview.pct}%)`
                  : null}
              </p>
            ) : signed !== null && costBasis ? (
              <p role="status" className="text-sm text-negative">
                A loss cannot be bigger than the cost of the position.
              </p>
            ) : null}
          </>
        ) : (
          <Field label={`NAV per unit (${currency})`}>
            <Input inputMode="decimal" value={nav} onChange={(e) => setNav(e.target.value)} />
          </Field>
        )}
        <Field label="Note (optional)">
          <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </SheetShell>
  )
}
