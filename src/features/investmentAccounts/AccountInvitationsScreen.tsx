import { InvitationInbox } from '@/shared/sharing/InvitationInbox'
import { useAnswerAccountInvitation, useSharedAccountInvitations } from './hooks'

/** Invitations to share someone else's investment account. Accepting attaches it to a space of yours, read-only. */
export function AccountInvitationsScreen() {
  const invitations = useSharedAccountInvitations()
  const answer = useAnswerAccountInvitation()

  return (
    <InvitationInbox
      title="Shared investment accounts"
      emptyDescription="When someone shares an investment account with you, it shows up here."
      invitations={invitations.data?.map((inv) => {
        const account = (inv.account ?? {}) as { name?: string; kind?: string }
        return {
          participantId: inv.participantId,
          ownerName: inv.ownerName,
          sharePct: inv.sharePct,
          shareBps: inv.shareBps,
          name: account.name,
        }
      })}
      isPending={invitations.isPending}
      isError={invitations.isError}
      onRetry={() => void invitations.refetch()}
      answer={answer}
    />
  )
}
