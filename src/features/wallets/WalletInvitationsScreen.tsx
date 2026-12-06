import { InvitationInbox } from '@/shared/sharing/InvitationInbox'
import { useAnswerWalletInvitation, useSharedWalletInvitations } from './hooks'

/** Invitations to share someone else's wallet. Accepting attaches it to a space of yours, read-only. */
export function WalletInvitationsScreen() {
  const invitations = useSharedWalletInvitations()
  const answer = useAnswerWalletInvitation()

  return (
    <InvitationInbox
      title="Shared wallets"
      emptyDescription="When someone shares a wallet with you, it shows up here."
      invitations={invitations.data?.map((inv) => {
        const wallet = (inv.wallet ?? {}) as { name?: string; icon?: string }
        return {
          participantId: inv.participantId,
          ownerName: inv.ownerName,
          sharePct: inv.sharePct,
          shareBps: inv.shareBps,
          name: wallet.name,
          icon: wallet.icon,
        }
      })}
      isPending={invitations.isPending}
      isError={invitations.isError}
      onRetry={() => void invitations.refetch()}
      answer={answer}
    />
  )
}
