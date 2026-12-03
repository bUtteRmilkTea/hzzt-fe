import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { useAnswerAccountInvitation } from '@/features/investmentAccounts/hooks'
import { useAnswerInvitation } from '@/features/investments/hooks'
import { useAnswerWalletInvitation } from '@/features/wallets/hooks'
import { errorMessage } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { Field } from '@/shared/ui/Field'
import { Select } from '@/shared/ui/Select'
import { SheetShell } from '@/shared/ui/SheetShell'
import { useToast } from '@/shared/ui/Toast'
import type { InboxItem } from './hooks'

const COPY: Record<InboxItem['kind'], { title: string; what: string }> = {
  wallet: { title: 'Join a shared wallet?', what: 'a wallet' },
  account: { title: 'Join a shared investment account?', what: 'an investment account' },
  investment: { title: 'Join a shared investment?', what: 'an investment' },
}

/**
 * The detail of one invitation, with the choice to join or not. Joining attaches the shared item
 * to a space of yours, read-only. The sheet closes once the answer is saved.
 */
export function InvitationDialog({
  item,
  onClose,
}: {
  item: InboxItem | null
  onClose: () => void
}) {
  const { spaces, space } = useSpace()
  const toast = useToast()
  const [chosen, setChosen] = useState<string | null>(null)
  const wallet = useAnswerWalletInvitation()
  const account = useAnswerAccountInvitation()
  const investment = useAnswerInvitation()
  const answerer =
    item?.kind === 'wallet' ? wallet : item?.kind === 'account' ? account : investment
  const spaceId = chosen ?? space.id

  const answer = (accept: boolean) => {
    if (!item) return
    answerer.mutate(
      { participantId: item.participantId, accept: accept ? { spaceId } : null },
      {
        onSuccess: () => {
          toast.show(accept ? 'Added to your space' : 'Invitation declined', 'success')
          setChosen(null)
          onClose()
        },
        onError: (e) => toast.show(errorMessage(e), 'error'),
      },
    )
  }

  const copy = item ? COPY[item.kind] : null
  return (
    <SheetShell
      open={item !== null}
      onOpenChange={(o) => {
        if (!o) {
          setChosen(null)
          onClose()
        }
      }}
      title={copy?.title ?? 'Invitation'}
      {...(item ? { description: `${item.ownerName} invited you to ${copy?.what}.` } : {})}
      footer={
        <div className="flex flex-col gap-2">
          <Button block disabled={answerer.isPending} onClick={() => answer(true)}>
            {answerer.isPending ? 'Please wait…' : 'Join'}
          </Button>
          <Button variant="ghost" block disabled={answerer.isPending} onClick={() => answer(false)}>
            Decline
          </Button>
        </div>
      }
    >
      {item ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-3 text-2xl"
            >
              {item.icon}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-medium">{item.title}</p>
              <p className="text-sm text-label-secondary">{item.kindLine}</p>
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-label-secondary">From</dt>
            <dd className="text-right font-medium">{item.ownerName}</dd>
            <dt className="text-label-secondary">Your share</dt>
            <dd className="text-right font-medium tabular">{item.sharePct}%</dd>
            {item.invitedAt ? (
              <>
                <dt className="text-label-secondary">Invited</dt>
                <dd className="text-right font-medium">
                  {format(parseISO(item.invitedAt), 'd MMM yyyy')}
                </dd>
              </>
            ) : null}
            <dt className="text-label-secondary">Access</dt>
            <dd className="text-right font-medium">View only</dd>
          </dl>
          <Field label="Add it to space">
            <Select value={spaceId} onChange={(e) => setChosen(e.target.value)}>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.avatarEmoji} {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      ) : null}
    </SheetShell>
  )
}
