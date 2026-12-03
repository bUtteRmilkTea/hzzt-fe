import { createFileRoute } from '@tanstack/react-router'
import { WalletSharingScreen } from '@/features/wallets/WalletSharingScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/wallets/$id/sharing')({
  component: WalletSharingScreen,
})
