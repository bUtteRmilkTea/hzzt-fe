import { createFileRoute } from '@tanstack/react-router'
import { RecurringEditScreen } from '@/features/recurring/RecurringFormScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/recurring/$id')({
  component: RecurringEditScreen,
})
