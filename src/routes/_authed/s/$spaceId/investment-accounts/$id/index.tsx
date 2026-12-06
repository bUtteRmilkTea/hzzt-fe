import { createFileRoute } from '@tanstack/react-router'
import { RequireFullTracking } from '@/app/RequireFullTracking'
import { AccountDetailScreen } from '@/features/investmentAccounts/AccountDetailScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/investment-accounts/$id/')({
  component: () => (
    <RequireFullTracking>
      <AccountDetailScreen />
    </RequireFullTracking>
  ),
})
