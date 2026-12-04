import { Slot } from '@radix-ui/react-slot'
import { Plus } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from './cn'

interface AddTileProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Render the child (a router `Link`) instead of a button. */
  asChild?: boolean
}

/**
 * The page's "add one" action, drawn as the next empty slot in the list it adds to. It lives in the
 * content, so it exists only on its own page and grows with the list instead of floating over it.
 */
export function AddTile({ className, asChild, children, type, ...props }: AddTileProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(
        'flex min-h-16 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-strong px-4 text-base font-medium text-label-secondary transition-[transform,background-color,color] duration-150 hover:bg-surface-1 hover:text-label active:scale-[0.99]',
        className,
      )}
      {...(asChild ? {} : { type: type ?? 'button' })}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          <Plus aria-hidden className="size-5" />
          {children}
        </>
      )}
    </Comp>
  )
}
