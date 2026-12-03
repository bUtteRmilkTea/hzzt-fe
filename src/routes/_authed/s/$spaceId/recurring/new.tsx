import { createFileRoute } from '@tanstack/react-router'
import { RecurringCreateScreen } from '@/features/recurring/RecurringFormScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/recurring/new')({
  component: RecurringCreateScreen,
})
