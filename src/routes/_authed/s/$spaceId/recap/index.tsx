import { createFileRoute } from '@tanstack/react-router'
import { RecapScreen } from '@/features/growth/RecapScreen'

export const Route = createFileRoute('/_authed/s/$spaceId/recap/')({ component: RecapScreen })
