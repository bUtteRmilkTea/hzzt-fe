import { createFileRoute } from '@tanstack/react-router'
import { RequireFullTracking } from '@/app/RequireFullTracking'
import { OwedScreen } from '@/features/assets/OwedScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/assets/owed')({
  component: function Owed() {
    return (
      <RequireFullTracking>
        <OwedScreen />
      </RequireFullTracking>
    )
  },
})
