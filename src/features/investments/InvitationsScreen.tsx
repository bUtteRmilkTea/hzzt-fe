import { InvitationInbox } from '@/shared/sharing/InvitationInbox'
import { useAnswerInvitation, useSharedInvitations } from './hooks'

/** Invitations to share someone else's investment. Accepting attaches it to a space of yours. */
export function InvitationsScreen() {
  const invitations = useSharedInvitations()
  const answer = useAnswerInvitation()

  return (
    <InvitationInbox
      title="Shared investments"
      emptyDescription="When someone shares an investment with you, it shows up here."
      invitations={invitations.data?.map((inv) => {
        const investment = (inv.investment ?? {}) as {
          name?: string
          symbol?: string
          icon?: string
        }
        return {
          participantId: inv.participantId,
          ownerName: inv.ownerName,
          sharePct: inv.sharePct,
          shareBps: inv.shareBps,
          name: investment.name,
          symbol: investment.symbol,
          icon: investment.icon,
        }
      })}
      isPending={invitations.isPending}
      isError={invitations.isError}
      onRetry={() => void invitations.refetch()}
      answer={answer}
    />
  )
}
