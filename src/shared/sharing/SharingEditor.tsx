import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage, toAppError } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { cn } from '@/shared/ui/cn'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import {
  MAX_PARTICIPANTS,
  type ShareRow,
  shareProblem,
  shareTotal,
  toParticipantsBody,
} from './shareRows'

let seq = 0
const key = () => `row-${++seq}`

export interface ParticipantLike {
  role?: string
  status?: string
  displayName?: string
  email?: string
  sharePct?: string
}

export interface SharingEditorProps {
  title: string
  /** Shown under the title. */
  description: string
  /** True once the entity itself is known to be read-only (shared into this space, not owned). */
  sharedIn: boolean
  /** True while the entity or the participant list is still loading. */
  isPending: boolean
  isError: boolean
  error?: unknown
  onRetry: () => void
  participants: ParticipantLike[] | undefined
  save: {
    mutate: (
      body: ReturnType<typeof toParticipantsBody>,
      opts: { onSuccess: () => void; onError: (e: unknown) => void },
    ) => void
    isPending: boolean
  }
  readOnlyTitle?: string
  readOnlyDescription?: string
}

/** Owner-only: edit who shares an entity by percentage. A full replacement, submittable only at exactly 100.00%. */
export function SharingEditor({
  title,
  description,
  sharedIn,
  isPending,
  isError,
  error,
  onRetry,
  participants,
  save,
  readOnlyTitle = 'Only the owner can change sharing',
  readOnlyDescription = 'This is shared with you, so it is read-only.',
}: SharingEditorProps) {
  const toast = useToast()
  const [rows, setRows] = useState<ShareRow[] | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  // Seed the editor once, from what the server has.
  useEffect(() => {
    if (rows !== null || !participants) return
    const active = participants.filter((p) => p.status !== 'REMOVED' && p.status !== 'DECLINED')
    setRows(
      active.length
        ? active.map((p) => ({
            key: key(),
            isOwner: p.role === 'OWNER',
            displayName: p.displayName ?? '',
            email: p.email ?? '',
            sharePct: p.sharePct ?? '0',
          }))
        : [{ key: key(), isOwner: true, displayName: 'Me', email: '', sharePct: '100' }],
    )
  }, [participants, rows])

  if (isPending)
    return (
      <Page width="form">
        <Skeleton className="h-64" />
      </Page>
    )
  if (sharedIn) {
    return (
      <Page width="form">
        <EmptyState title={readOnlyTitle} description={readOnlyDescription} />
      </Page>
    )
  }
  if (isError || !rows) {
    return (
      <Page width="form">
        <EmptyState
          title="Couldn't load sharing"
          description={isError ? errorMessage(error) : undefined}
          action={<Button onClick={onRetry}>Try again</Button>}
        />
      </Page>
    )
  }

  const total = shareTotal(rows)
  const problem = shareProblem(rows)
  const exact = total.equals(100)
  const update = (k: string, patch: Partial<ShareRow>) =>
    setRows(rows.map((r) => (r.key === k ? { ...r, ...patch } : r)))

  return (
    <Page width="form" gap={5}>
      <PageHeader title={title} />
      <p className="text-sm text-label-secondary">{description}</p>

      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.key}>
            <Card className="flex flex-col gap-3">
              <div className="grid grid-cols-[1fr_6rem] gap-3">
                <Field label={r.isOwner ? 'You' : 'Name'}>
                  <Input
                    value={r.displayName}
                    disabled={r.isOwner}
                    onChange={(e) => update(r.key, { displayName: e.target.value })}
                  />
                </Field>
                <Field label="Share %">
                  <Input
                    inputMode="decimal"
                    value={r.sharePct}
                    aria-label={`${r.displayName || 'Participant'} share percent`}
                    onChange={(e) => update(r.key, { sharePct: e.target.value })}
                  />
                </Field>
              </div>
              {r.isOwner ? null : (
                <>
                  <Field
                    label="Email (optional)"
                    hint="Adds an invitation to someone with an account"
                  >
                    <Input
                      type="email"
                      value={r.email}
                      onChange={(e) => update(r.key, { email: e.target.value })}
                    />
                  </Field>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-end text-negative"
                    onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                  >
                    <Trash2 aria-hidden className="size-4" /> Remove
                  </Button>
                </>
              )}
            </Card>
          </li>
        ))}
      </ul>

      <Button
        variant="secondary"
        disabled={rows.length >= MAX_PARTICIPANTS}
        onClick={() =>
          setRows([
            ...rows,
            { key: key(), isOwner: false, displayName: '', email: '', sharePct: '' },
          ])
        }
      >
        <Plus aria-hidden className="size-4" /> Add person
      </Button>

      <div
        className="sticky bottom-24 flex flex-col gap-2 rounded-lg border border-border bg-surface-1 p-4"
        data-testid="share-total"
      >
        <p className="flex justify-between font-semibold">
          <span>Total</span>
          <span className={cn('tabular', exact ? 'text-positive' : 'text-negative')}>
            {total.toFixed(2)}%
          </span>
        </p>
        {problem ? (
          <p role="status" className="text-sm text-label-secondary">
            {problem}
          </p>
        ) : null}
        {serverError ? (
          <p role="alert" className="text-sm text-negative">
            {serverError}
          </p>
        ) : null}
        <Button
          disabled={problem !== null || save.isPending}
          onClick={() => {
            setServerError(null)
            save.mutate(toParticipantsBody(rows), {
              onSuccess: () => toast.show('Sharing saved', 'success'),
              onError: (e) =>
                setServerError(
                  toAppError(e).code === 'VALIDATION_FAILED'
                    ? 'Check the highlighted fields.'
                    : errorMessage(e),
                ),
            })
          }}
        >
          {save.isPending ? 'Saving…' : 'Save sharing'}
        </Button>
      </div>
    </Page>
  )
}
