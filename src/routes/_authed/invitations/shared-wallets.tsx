import { createFileRoute } from '@tanstack/react-router'
import { WalletInvitationsScreen } from '@/features/wallets/WalletInvitationsScreen'

export const Route = createFileRoute('/_authed/invitations/shared-wallets')({
  component: WalletInvitationsScreen,
})
