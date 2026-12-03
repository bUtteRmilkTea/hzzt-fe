import { Link } from '@tanstack/react-router'
import { Repeat } from 'lucide-react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { cn } from '@/shared/ui/cn'
import { useDueCount } from './hooks'

/** On Home: planned salary or bills waiting for a confirmation. Shows nothing when none are due. */
export function DueBanner() {
  const { space } = useSpace()
  const due = useDueCount(space.id)
  if (due === 0) return null
  return (
    <Link
      to="/s/$spaceId/recurring"
      params={{ spaceId: space.id }}
      className={cn(
        'card-interactive flex min-h-12 items-center gap-3 rounded-lg border border-accent bg-surface-1 px-4 py-3 text-sm font-medium',
      )}
    >
      <Repeat aria-hidden className="size-5 shrink-0 text-accent" />
      <span className="flex-1">
        {due === 1 ? '1 planned payment is due' : `${due} planned payments are due`}
      </span>
      <span className="text-accent">Review</span>
    </Link>
  )
}
