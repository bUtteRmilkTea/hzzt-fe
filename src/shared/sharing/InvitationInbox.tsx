import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Field } from '@/shared/ui/Field'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Select } from '@/shared/ui/Select'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import { bpsToPct } from './shareRows'

export interface InvitationLike {
  participantId?: string
  ownerName?: string
  sharePct?: string
  shareBps?: number
  /** e.g. the investment, wallet or account this invitation is for. */
  icon?: string
  name?: string
  symbol?: string
}

export interface InvitationInboxProps {
  title: string
  emptyDescription: string
  invitations: InvitationLike[] | undefined
  isPending: boolean
  isError: boolean
  onRetry: () => void
  answer: {
    mutate: (
      v: { participantId: string; accept: { spaceId: string } | null },
      opts: { onSuccess: () => void; onError: (e: unknown) => void },
    ) => void
    isPending: boolean
  }
}

/** Invitations to share someone else's investment, wallet or account. Accepting attaches it to a space of yours. */
export function InvitationInbox({
  title,
  emptyDescription,
  invitations,
  isPending,
  isError,
  onRetry,
  answer,
}: InvitationInboxProps) {
  const { spaces, space } = useSpace()
  const toast = useToast()
  const [chosen, setChosen] = useState<Record<string, string>>({})

  return (
    <Page width="form">
      <PageHeader title={title} />
      {isPending ? (
        <Skeleton className="h-28" />
      ) : isError ? (
        <EmptyState
          title="Couldn't load invitations"
          action={<Button onClick={onRetry}>Try again</Button>}
        />
      ) : !invitations || invitations.length === 0 ? (
        <EmptyState title="No invitations" description={emptyDescription} />
      ) : (
        <ul className="flex flex-col gap-3">
          {invitations.map((inv) => {
            const pid = inv.participantId as string
            const spaceId = chosen[pid] ?? space.id
            return (
              <li key={pid}>
                <Card className="flex flex-col gap-3">
                  <div>
                    <p className="font-medium">
                      <span aria-hidden>{inv.icon}</span> {inv.name}{' '}
                      {inv.symbol ? `(${inv.symbol})` : ''}
                    </p>
                    <p className="text-sm text-label-secondary">
                      From {inv.ownerName} · your share {inv.sharePct ?? bpsToPct(inv.shareBps)}%
                    </p>
                  </div>
                  <Field label="Add it to space">
                    <Select
                      value={spaceId}
                      onChange={(e) => setChosen({ ...chosen, [pid]: e.target.value })}
                    >
                      {spaces.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.avatarEmoji} {s.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <div className="flex gap-3">
                    <Button
                      className="flex-1"
                      disabled={answer.isPending}
                      onClick={() =>
                        answer.mutate(
                          { participantId: pid, accept: { spaceId } },
                          {
                            onSuccess: () => toast.show('Added to your space', 'success'),
                            onError: (e) => toast.show(errorMessage(e), 'error'),
                          },
                        )
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      className="flex-1"
                      variant="secondary"
                      disabled={answer.isPending}
                      onClick={() =>
                        answer.mutate(
                          { participantId: pid, accept: null },
                          {
                            onSuccess: () => toast.show('Declined', 'success'),
                            onError: (e) => toast.show(errorMessage(e), 'error'),
                          },
                        )
                      }
                    >
                      Decline
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </Page>
  )
}
