import { Check, CircleAlert, Info } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useSpring } from '@/shared/motion'
import { MotionRoot } from '@/shared/motion/MotionRoot'

export interface ToastItem {
  id: number
  message: string
  tone: 'default' | 'error' | 'success'
  action?: { label: string; onClick: () => void }
}

const ICON = { success: Check, error: CircleAlert, default: Info } as const

/**
 * The animated toast list. Lazy-loaded by ToastProvider so motion stays out of the initial bundle.
 * A dark pill at the bottom: the tone is carried by its icon, never by colour alone.
 */
export default function ToastList({ items }: { items: ToastItem[] }) {
  const transition = useSpring('list')
  return (
    <MotionRoot>
      <AnimatePresence initial={false}>
        {items.map((t) => {
          const Icon = ICON[t.tone]
          return (
            <m.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={transition}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-hero-bg py-2 pr-2 pl-4 text-sm font-medium text-hero-label shadow-sheet"
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className={t.action ? '' : 'pr-3'}>{t.message}</span>
              {t.action ? (
                <button
                  type="button"
                  onClick={t.action.onClick}
                  className="min-h-10 rounded-full bg-hero-label/15 px-4 font-semibold hover:bg-hero-label/25"
                >
                  {t.action.label}
                </button>
              ) : null}
            </m.div>
          )
        })}
      </AnimatePresence>
    </MotionRoot>
  )
}
