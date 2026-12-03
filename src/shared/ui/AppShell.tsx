import { Link, type LinkProps, useNavigate } from '@tanstack/react-router'
import {
  Clock,
  House,
  Inbox,
  Landmark,
  Moon,
  Plus,
  Repeat,
  Search,
  Sun,
  Target,
  Wallet,
} from 'lucide-react'
import * as m from 'motion/react-m'
import { type ComponentType, type ReactNode, useEffect } from 'react'
import { useSession } from '@/app/providers/SessionProvider'
import { useTheme } from '@/app/providers/ThemeProvider'
import { useInbox } from '@/features/inbox/hooks'
import { useDueCount } from '@/features/recurring/hooks'
import { useSpring } from '@/shared/motion'
import { cn } from './cn'
import { useLayout } from './layout'
import { NavIndicator, useNavIndicator } from './NavIndicator'
import { requestHistorySearchFocus } from './searchFocus'

interface NavItem {
  /** Every destination lives under /s/$spaceId. */
  to: Extract<LinkProps['to'], `/s/$spaceId${string}`>
  label: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  exact?: boolean
}

/** Four destinations. The centre "add" button is separate (plan F1-T06). */
export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/s/$spaceId', label: 'Home', icon: House, exact: true },
  { to: '/s/$spaceId/history', label: 'History', icon: Clock },
  { to: '/s/$spaceId/wallets', label: 'Wallets', icon: Wallet },
  { to: '/s/$spaceId/assets', label: 'Assets', icon: Landmark },
]

/** Top bar only; on a phone the tab bar keeps its four slots and Recurring sits in Settings. */
const TOP_ONLY_ITEMS: readonly NavItem[] = [
  { to: '/s/$spaceId/goals', label: 'Goals', icon: Target },
  { to: '/s/$spaceId/recurring', label: 'Recurring', icon: Repeat },
]

interface AppShellProps {
  children: ReactNode
  onAdd: () => void
  /** The active space, used to build every nav link. */
  spaceId: string
  /** The space switcher. It is the brand block on desktop and the header's left side on a phone. */
  brand?: ReactNode
  /** Extra header control shown before the others (the reveal-amounts toggle). */
  reveal?: ReactNode
}

const roundButton =
  'inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-1 text-label shadow-card transition-transform duration-150 hover:bg-surface-3 active:scale-[0.97]'

function NavLink({
  item,
  layout,
  spaceId,
  badge = 0,
}: {
  item: NavItem
  layout: 'tab' | 'top'
  spaceId: string
  /** A count shown after the label (plans waiting for a confirmation). */
  badge?: number
}) {
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      params={{ spaceId }}
      activeOptions={{ exact: item.exact ?? false }}
      className={cn(
        'group relative z-10 flex items-center text-label-secondary transition-colors duration-150 [&.active]:text-hero-label',
        layout === 'tab'
          ? 'min-h-12 min-w-12 flex-1 flex-col justify-center gap-0.5 rounded-full text-xs font-medium'
          : 'min-h-12 justify-center gap-2 rounded-full px-4 text-sm font-medium hover:text-label [&.active]:hover:text-hero-label',
      )}
    >
      <Icon aria-hidden className={layout === 'tab' ? 'size-6' : 'size-5'} />
      <span className={cn(layout === 'top' && 'sr-only min-[1180px]:not-sr-only')}>
        {item.label}
      </span>
      {badge > 0 ? (
        <span
          role="status"
          aria-label={`${badge} due`}
          className="min-w-5 rounded-full bg-hero-bg px-1.5 text-center text-xs font-semibold text-hero-label group-[.active]:bg-hero-label group-[.active]:text-hero-bg"
        >
          {badge}
        </span>
      ) : null}
    </Link>
  )
}

function AddButton({ onAdd, layout }: { onAdd: () => void; layout: 'tab' | 'top' }) {
  const press = useSpring('press')
  return (
    <m.button
      type="button"
      onClick={onAdd}
      aria-label="Add transaction"
      whileTap={{ scale: 0.95 }}
      transition={press}
      className={cn(
        'flex items-center justify-center bg-hero-bg text-hero-label',
        layout === 'tab'
          ? 'mx-1 size-14 shrink-0 rounded-full shadow-card'
          : 'min-h-12 shrink-0 gap-2 rounded-full px-5 text-sm font-semibold',
      )}
    >
      <Plus aria-hidden className={layout === 'tab' ? 'size-6' : 'size-5'} />
      {layout === 'top' ? <span>Add</span> : null}
    </m.button>
  )
}

/** Opens History with its search field focused. Also bound to Cmd/Ctrl+K on desktop. */
function SearchPill({ spaceId }: { spaceId: string }) {
  const navigate = useNavigate()
  const open = () => {
    requestHistorySearchFocus()
    void navigate({ to: '/s/$spaceId/history', params: { spaceId } })
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        requestHistorySearchFocus()
        void navigate({ to: '/s/$spaceId/history', params: { spaceId } })
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navigate, spaceId])
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Search transactions"
      className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-surface-1 px-4 text-sm text-label-secondary shadow-card transition-transform duration-150 hover:bg-surface-3 active:scale-[0.97] min-[1280px]:min-w-44"
    >
      <Search aria-hidden className="size-5" />
      <span className="hidden min-[1280px]:inline">Search…</span>
      <kbd className="ml-auto hidden rounded-md bg-surface-3 px-1.5 py-0.5 text-xs font-medium text-label-secondary min-[1280px]:inline">
        ⌘K
      </kbd>
    </button>
  )
}

function ThemeToggle() {
  const { resolved, setTheme } = useTheme()
  const toLight = resolved === 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(toLight ? 'light' : 'dark')}
      aria-label={toLight ? 'Switch to light theme' : 'Switch to dark theme'}
      className={roundButton}
    >
      {toLight ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
    </button>
  )
}

/** The inbox: shared wallets and investments waiting for an answer. The badge is their count. */
function InboxButton() {
  const { count } = useInbox()
  return (
    <Link
      to="/inbox"
      aria-label={count > 0 ? `Inbox, ${count} waiting` : 'Inbox'}
      className={cn(roundButton, 'relative')}
    >
      <Inbox aria-hidden className="size-5" />
      {count > 0 ? (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-hero-bg px-1 text-center text-xs font-semibold text-hero-label ring-2 ring-bg"
        >
          {count}
        </span>
      ) : null}
    </Link>
  )
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : [parts[0]]
  return letters
    .map((p) => p?.[0] ?? '')
    .join('')
    .toUpperCase()
}

/** Opens Settings. The initials are decoration; the label names the destination. */
function AvatarLink() {
  const { user } = useSession()
  return (
    <Link
      to="/settings"
      aria-label="Settings"
      className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-3 text-sm font-semibold text-label transition-transform duration-150 hover:bg-border-strong active:scale-[0.97]"
    >
      <span aria-hidden>{user ? initials(user.name) || '·' : '·'}</span>
    </Link>
  )
}

function TopNav({ spaceId }: { spaceId: string }) {
  const { ref, box, animate } = useNavIndicator()
  const due = useDueCount(spaceId)
  return (
    <nav
      ref={ref}
      aria-label="Primary"
      className="relative flex items-center gap-1 rounded-full bg-surface-1 p-1.5 shadow-card"
    >
      <NavIndicator box={box} animate={animate} shape="full" tone="ink" />
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.label} item={item} layout="top" spaceId={spaceId} />
      ))}
      {TOP_ONLY_ITEMS.map((item) => (
        <NavLink
          key={item.label}
          item={item}
          layout="top"
          spaceId={spaceId}
          badge={item.label === 'Recurring' ? due : 0}
        />
      ))}
    </nav>
  )
}

function TabNav({ spaceId, onAdd }: { spaceId: string; onAdd: () => void }) {
  const { ref, box, animate } = useNavIndicator()
  const [home, history, wallets, assets] = NAV_ITEMS as [NavItem, NavItem, NavItem, NavItem]
  return (
    <nav
      ref={ref}
      aria-label="Primary"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      className="fixed inset-x-4 z-40 mx-auto flex max-w-md items-center rounded-full bg-surface-1 px-2 py-1.5 shadow-sheet supports-[backdrop-filter]:bg-chrome supports-[backdrop-filter]:backdrop-blur-[20px]"
    >
      <NavIndicator box={box} animate={animate} shape="full" tone="ink" />
      <NavLink item={home} layout="tab" spaceId={spaceId} />
      <NavLink item={history} layout="tab" spaceId={spaceId} />
      <AddButton onAdd={onAdd} layout="tab" />
      <NavLink item={wallets} layout="tab" spaceId={spaceId} />
      <NavLink item={assets} layout="tab" spaceId={spaceId} />
    </nav>
  )
}

/** One shell, chosen by a single media query (read once in LayoutProvider). */
export function AppShell({ children, onAdd, spaceId, brand, reveal }: AppShellProps) {
  const { isDesktop } = useLayout()

  if (isDesktop) {
    return (
      <div className="min-h-dvh">
        <header className="sticky top-0 z-30 grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-8 pt-[calc(var(--safe-top)+1.5rem)] pb-4">
          <div className="flex min-w-0 items-center">{brand}</div>
          <TopNav spaceId={spaceId} />
          <div className="flex items-center justify-end gap-2">
            {reveal}
            <SearchPill spaceId={spaceId} />
            <ThemeToggle />
            <InboxButton />
            <AvatarLink />
            <AddButton onAdd={onAdd} layout="top" />
          </div>
        </header>
        <main className="px-[var(--content-px)] pt-4 pb-12">{children}</main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-bg/90 px-4 pt-[calc(var(--safe-top)+0.75rem)] pb-2 backdrop-blur-[20px]">
        {brand}
        <div className="flex items-center gap-1">
          {reveal}
          <InboxButton />
          <AvatarLink />
        </div>
      </header>
      <main className="px-[var(--content-px)] pt-6 pb-32">{children}</main>
      <TabNav spaceId={spaceId} onAdd={onAdd} />
    </div>
  )
}
