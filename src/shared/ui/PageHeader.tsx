import { Link } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  /** Show a back link to the settings index. */
  backToSettings?: boolean
  action?: ReactNode
}

/**
 * D-F52: no page draws a visible title (the nav already shows where you are). Every page has exactly
 * one `h1` for screen readers, and the back link and the page action live in a title-less toolbar.
 * Do not draw the title.
 */
export function PageHeader({ title, backToSettings, action }: PageHeaderProps) {
  const back = backToSettings ? (
    <Link
      to="/settings"
      aria-label="Back to settings"
      className="-ml-3 inline-flex size-12 items-center justify-center rounded-full text-label-secondary hover:bg-surface-3"
    >
      <ChevronLeft aria-hidden className="size-6" />
    </Link>
  ) : null

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {backToSettings || action ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center">{back}</div>
          {action}
        </div>
      ) : null}
    </>
  )
}
