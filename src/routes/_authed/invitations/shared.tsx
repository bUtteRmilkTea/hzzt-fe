import { createFileRoute } from '@tanstack/react-router'
import { RequireFullTracking } from '@/app/RequireFullTracking'
import { AccountInvitationsScreen } from '@/features/investmentAccounts/AccountInvitationsScreen'

export const Route = createFileRoute('/_authed/invitations/shared')({
  component: () => (
    <RequireFullTracking>
      <AccountInvitationsScreen />
    </RequireFullTracking>
  ),
})
