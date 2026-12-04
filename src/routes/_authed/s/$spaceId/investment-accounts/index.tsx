import { createFileRoute } from '@tanstack/react-router'
import { RequireFullTracking } from '@/app/RequireFullTracking'
import { AccountsScreen } from '@/features/investmentAccounts/AccountsScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/investment-accounts/')({
  component: () => (
    <RequireFullTracking>
      <AccountsScreen />
    </RequireFullTracking>
  ),
})
