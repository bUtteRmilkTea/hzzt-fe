import { createFileRoute } from '@tanstack/react-router'
import { RequireFullTracking } from '@/app/RequireFullTracking'
import { AccountSharingScreen } from '@/features/investmentAccounts/AccountSharingScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/investment-accounts/$id/sharing')({
  component: () => (
    <RequireFullTracking>
      <AccountSharingScreen />
    </RequireFullTracking>
  ),
})
