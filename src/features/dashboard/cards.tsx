import { Link, useNavigate } from '@tanstack/react-router'
import { format, getISODay, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Target, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { useGoals } from '@/features/goals/hooks'
import { useNetWorthHistory, useNetWorthSummary } from '@/shared/api/networth'
import { BarChart, DonutChart, LineChart } from '@/shared/charts'
import { categoryNameLabel, useLanguage } from '@/shared/i18n'
import { toDecimal } from '@/shared/money'
import { useGrow } from '@/shared/motion/useGrow'
import { type Period, periodToSearch } from '@/shared/period'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { cardClass } from '@/shared/ui/Card'
import { cn } from '@/shared/ui/cn'
import { EmptyState } from '@/shared/ui/EmptyState'
import { useLayout } from '@/shared/ui/layout'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Skeleton } from '@/shared/ui/Skeleton'
import { StatCard } from '@/shared/ui/StatCard'
import { WarningsStrip } from '@/shared/ui/WarningsStrip'
import { type BreakdownType, useAnalytics, useBreakdown, useCalendar, useOverview } from './hooks'
import { RANGES, type Range, shiftMonth } from './search'

const Card = ({
  title,
  children,
  action,
  className,
}: {
  title: string
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}) => (
  <section aria-label={title} className={cn(cardClass, 'flex flex-col gap-3 lg:gap-4', className)}>
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-medium">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)

const Retry = ({ what, onRetry }: { what: string; onRetry: () => void }) => (
  <EmptyState
    title={`Couldn't load ${what}`}
    action={<Button onClick={onRetry}>Try again</Button>}
  />
)

/** A signed change, or a dash when the previous value was 0 (never a made-up 0%). */
export function ChangeText({ pct }: { pct: string | null }) {
  if (pct === null) {
    return (
      <span>
        <span aria-hidden>—</span>
        <span className="sr-only">No previous data to compare</span>
      </span>
    )
  }
  const neg = pct.startsWith('-')
  return (
    <span className="tabular">
      {neg ? '' : '+'}
      {pct}%
    </span>
  )
}

// ---- overview ----------------------------------------------------------------

export function OverviewCard({ period }: { period: Period }) {
  const { space } = useSpace()
  const q = useOverview(space.id, period)
  if (q.isPending) return <Skeleton className="h-28" />
  if (q.isError) return <Retry what="your overview" onRetry={() => void q.refetch()} />
  const o = q.data
  return (
    <div className="flex flex-col gap-3" data-testid="overview">
      {/* One column where the cell would be narrower than "IDR 5,000,000" (phones, and the 4/12 desktop rail). */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <StatCard
          label="Expenses"
          value={<Amount animate value={o.expense} currency={o.currency || space.baseCurrency} />}
          note={
            <span data-testid="expense-change">
              {o.previous ? (
                toDecimal(o.previous.expense).isZero() ? (
                  'No spending last period'
                ) : (
                  <>
                    <Amount
                      value={o.previous.expense}
                      currency={o.currency || space.baseCurrency}
                    />{' '}
                    last period
                  </>
                )
              ) : (
                'All time'
              )}
            </span>
          }
        />
        <StatCard
          label="Income"
          value={<Amount animate value={o.income} currency={o.currency || space.baseCurrency} />}
          note={
            <span data-testid="income-change">
              {toDecimal(o.income).isZero() ? 'No income yet this period' : null}
              {o.previous && !toDecimal(o.previous.income).isZero() ? (
                <>
                  {toDecimal(o.income).isZero() ? ' · ' : null}
                  <Amount value={o.previous.income} currency={o.currency || space.baseCurrency} />{' '}
                  last period
                </>
              ) : null}
              {!o.previous ? 'All time' : null}
            </span>
          }
        />
      </div>
      <WarningsStrip warnings={o.warnings} />
    </div>
  )
}

/** A signed percentage from the server. Number() style sign checks only pick the colour. */
function PctFigure({ pct, testId, small }: { pct: string; testId: string; small?: boolean }) {
  const neg = pct.startsWith('-')
  return (
    <span
      data-testid={testId}
      className={cn(
        'tabular font-medium',
        small ? 'text-sm' : 'text-base',
        neg ? 'text-negative' : 'text-positive',
      )}
    >
      {neg ? '' : '+'}
      {pct}%
    </span>
  )
}

// ---- net worth ---------------------------------------------------------------

export function NetWorthCard({ range, onRange }: { range: Range; onRange: (r: Range) => void }) {
  const { space } = useSpace()
  const { isWide } = useLayout()
  const summary = useNetWorthSummary(space.id)
  const history = useNetWorthHistory(space.id, range)
  const change = history.data?.changePct
  const perf = history.data?.performancePct
  const moneyChange = history.data?.series?.netWorth.change ?? null
  const firstDate = history.data?.coverage?.firstPointDate ?? history.data?.points[0]?.date
  const sinceDate = firstDate ? format(parseISO(`${firstDate}T12:00:00`), 'd MMM') : null
  const [help, setHelp] = useState(false)
  return (
    <Card title={space.trackingMode === 'CASH_ONLY' ? 'Cash' : 'Net worth'}>
      {summary.isPending ? (
        <Skeleton className="h-9 w-48" />
      ) : summary.isSuccess ? (
        <div className="flex flex-wrap items-baseline gap-3">
          <Amount
            value={summary.data.netWorth}
            currency={summary.data.currency || space.baseCurrency}
            className="text-3xl font-medium lg:text-4xl"
            animate
          />
          {moneyChange !== null && sinceDate ? (
            <span className="flex flex-col">
              <span data-testid="nw-change" className="tabular text-base font-medium">
                <Amount
                  value={moneyChange}
                  currency={summary.data.currency || space.baseCurrency}
                  tone="auto"
                  signDisplay="always"
                />{' '}
                <span className="text-sm font-normal text-label-secondary">since {sinceDate}</span>
              </span>
              <span className="text-xs text-label-secondary">Change in value, incl. deposits</span>
            </span>
          ) : change !== null && change !== undefined ? (
            <span className="flex flex-col">
              <PctFigure testId="nw-change" pct={change} />
              <span className="text-xs text-label-secondary">Change in value</span>
            </span>
          ) : null}
          {perf !== null && perf !== undefined ? (
            <span className="flex flex-col">
              <PctFigure testId="nw-performance" pct={perf} small />
              <span className="text-xs text-label-secondary">Return, excl. deposits</span>
            </span>
          ) : null}
        </div>
      ) : null}
      {perf !== null && perf !== undefined ? (
        <div className="text-sm text-label-secondary">
          <button
            type="button"
            aria-expanded={help}
            onClick={() => setHelp((h) => !h)}
            className="min-h-12 underline decoration-dotted underline-offset-2"
          >
            What is this?
          </button>
          {help ? (
            <p role="note">
              Change in value is how much your net worth moved, including money you added or took
              out. Return leaves deposits and withdrawals out, so it shows how your money itself
              performed.
            </p>
          ) : null}
        </div>
      ) : null}
      <SegmentedControl
        aria-label="Net worth range"
        value={range}
        onValueChange={onRange}
        options={RANGES.map((r) => ({ value: r, label: r === 'ALL' ? 'All' : r }))}
      />
      {history.isPending ? (
        <LineChart
          loading
          height={isWide ? 190 : 160}
          data={[]}
          currency={space.baseCurrency}
          label="Net worth loading"
        />
      ) : history.isError ? (
        <Retry what="the chart" onRetry={() => void history.refetch()} />
      ) : (
        <LineChart
          data={history.data.points.map((p) => ({ date: p.date, value: p.netWorth, live: p.live }))}
          currency={history.data.currency || space.baseCurrency}
          label={`Net worth over ${range === 'ALL' ? 'all time' : `the last ${range}`}`}
          height={isWide ? 190 : 160}
          draw
        />
      )}
    </Card>
  )
}

// ---- category breakdown --------------------------------------------------------

export function BreakdownCard({ period }: { period: Period }) {
  const { space } = useSpace()
  const navigate = useNavigate()
  const [type, setType] = useState<BreakdownType>('EXPENSE')
  useLanguage() // re-render when the language changes
  const q = useBreakdown(space.id, period, type)
  return (
    <Card title="Categories">
      <SegmentedControl
        aria-label="Breakdown type"
        value={type}
        onValueChange={setType}
        options={[
          {
            value: 'EXPENSE',
            label: 'Expense',
            icon: <TrendingDown aria-hidden className="size-4" />,
          },
          { value: 'INCOME', label: 'Income', icon: <TrendingUp aria-hidden className="size-4" /> },
        ]}
      />
      {q.isPending ? (
        <Skeleton className="h-52" />
      ) : q.isError ? (
        <Retry what="the breakdown" onRetry={() => void q.refetch()} />
      ) : q.data.items.length === 0 ? (
        // Driven by the transactions in the period, never by the category list (F33-T01).
        <EmptyState
          title="No transactions yet"
          description="Add your first one to see where your money goes."
          action={
            <Button asChild>
              <Link
                to="/s/$spaceId/transactions/new"
                params={{ spaceId: space.id }}
                search={{ type: type === 'INCOME' ? 'INCOME' : 'EXPENSE' }}
              >
                Add transaction
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <WarningsStrip warnings={q.data.warnings} />
          <DonutChart
            label={`${type === 'EXPENSE' ? 'Expenses' : 'Income'} by category`}
            draw
            currency={q.data.currency || space.baseCurrency}
            centre={{
              value: String(q.data.items.reduce((n, i) => n + i.count, 0)),
              caption: 'transactions',
            }}
            slices={q.data.items.map((i) => ({
              key: i.key,
              amount: i.amount,
              name: categoryNameLabel(i.name),
              icon: i.icon,
              color: i.color ?? 'var(--label-tertiary)',
              pct: i.pct,
              count: i.count,
              // Uncategorised has no category to filter by, so it is shown but not tappable.
              interactive: i.categoryId !== null,
            }))}
            onSelect={(key) => {
              const item = q.data.items.find((i) => i.key === key)
              if (!item?.categoryId) return
              void navigate({
                to: '/s/$spaceId/history',
                params: { spaceId: space.id },
                search: { ...periodToSearch(period), categoryIds: [item.categoryId] },
              })
            }}
          />
        </>
      )}
    </Card>
  )
}

// ---- analytics ---------------------------------------------------------------

export function AnalyticsCard({ period }: { period: Period }) {
  const { space } = useSpace()
  const q = useAnalytics(space.id, period)
  const activeBuckets = (q.data?.buckets ?? []).filter(
    (b) => !toDecimal(b.income).isZero() || !toDecimal(b.expense).isZero(),
  )
  return (
    <Card title="Analytics">
      {q.isPending ? (
        <Skeleton className="h-48" />
      ) : q.isError ? (
        <Retry what="analytics" onRetry={() => void q.refetch()} />
      ) : (
        <>
          <WarningsStrip warnings={q.data.warnings} />
          <BarChart
            groups={q.data.buckets}
            currency={q.data.currency || space.baseCurrency}
            label="Income and expenses over the period"
            draw
          />
          {activeBuckets.length === 1 && q.data.buckets.length > 1 ? (
            <p className="text-sm text-label-secondary" data-testid="analytics-note">
              Activity only started in {activeBuckets[0]?.label}.
            </p>
          ) : null}
        </>
      )}
    </Card>
  )
}

// ---- calendar ----------------------------------------------------------------

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarCard({ month, onMonth }: { month: string; onMonth: (m: string) => void }) {
  const { space } = useSpace()
  const q = useCalendar(space.id, month)
  const [selected, setSelected] = useState<string | null>(null)
  const pickedDay = q.data?.days.find((d) => d.date === selected)
  const today = format(new Date(), 'yyyy-MM-dd')
  const first = parseISO(`${month}-01T12:00:00`)
  const blanks = getISODay(first) - 1 // Monday-first grid

  return (
    <Card
      title={format(first, 'MMMM yyyy')}
      action={
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous month"
            onClick={() => onMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next month"
            onClick={() => onMonth(shiftMonth(month, 1))}
          >
            <ChevronRight aria-hidden className="size-5" />
          </Button>
        </div>
      }
    >
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <Retry what="the calendar" onRetry={() => void q.refetch()} />
      ) : (
        <>
          <WarningsStrip warnings={q.data.warnings} />
          <div
            aria-hidden
            className="grid grid-cols-7 gap-1 text-center text-xs text-label-secondary"
          >
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <ul
            aria-label={`Activity in ${format(first, 'MMMM yyyy')}`}
            className="grid list-none grid-cols-7 gap-1 text-center"
          >
            {Array.from({ length: blanks }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: leading blank cells are positional
              <li key={`b${i}`} aria-hidden />
            ))}
            {q.data.days.map((d) => {
              const isToday = d.date === today
              const hasNet = !toDecimal(d.net).isZero()
              return (
                <li key={d.date}>
                  <button
                    type="button"
                    aria-pressed={selected === d.date}
                    onClick={() => setSelected((cur) => (cur === d.date ? null : d.date))}
                    aria-label={`${format(parseISO(`${d.date}T12:00:00`), 'd MMMM')}, ${d.count} transactions`}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'flex min-h-12 w-full flex-col items-center justify-start gap-0.5 rounded-md py-1 text-xs hover:bg-surface-3',
                      isToday && 'bg-accent/15 ring-1 ring-accent',
                      selected === d.date && 'bg-surface-3',
                    )}
                  >
                    <span className={cn('font-medium', isToday && 'text-accent')}>
                      {Number(d.date.slice(8))}
                    </span>
                    {hasNet ? (
                      <Amount
                        value={d.net}
                        currency={q.data.currency || space.baseCurrency}
                        tone="auto"
                        signDisplay="exceptZero"
                        compact
                        className="text-xs leading-tight"
                      />
                    ) : null}
                    {d.count > 0 ? (
                      <span
                        aria-hidden
                        className="size-1.5 rounded-full bg-label-tertiary"
                        data-testid="count-dot"
                      />
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
          {pickedDay ? (
            <div
              data-testid="day-panel"
              className="flex flex-col gap-2 rounded-md border border-border bg-surface-2 p-3 text-sm"
            >
              <p className="font-medium">
                {format(parseISO(`${pickedDay.date}T12:00:00`), 'EEEE, d MMMM')}
              </p>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                <dt className="text-label-secondary">Income</dt>
                <dd>
                  <Amount
                    value={pickedDay.income}
                    currency={q.data.currency || space.baseCurrency}
                  />
                </dd>
                <dt className="text-label-secondary">Expense</dt>
                <dd>
                  <Amount
                    value={pickedDay.expense}
                    currency={q.data.currency || space.baseCurrency}
                  />
                </dd>
                <dt className="text-label-secondary">Net</dt>
                <dd>
                  <Amount
                    value={pickedDay.net}
                    currency={q.data.currency || space.baseCurrency}
                    tone="auto"
                    signDisplay="exceptZero"
                  />
                </dd>
                <dt className="text-label-secondary">Transactions</dt>
                <dd className="tabular">{pickedDay.count}</dd>
              </dl>
              <Button variant="secondary" size="sm" asChild>
                <Link
                  to="/s/$spaceId/history"
                  params={{ spaceId: space.id }}
                  search={{ from: pickedDay.date, to: pickedDay.date }}
                >
                  View transactions
                </Link>
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}

// ---- goals ---------------------------------------------------------------------

/** A thin progress bar that grows from empty the first time it is seen. */
function GoalBar({ pct, achieved }: { pct: string | undefined; achieved: boolean }) {
  const n = Math.min(100, Math.max(0, Number(pct) || 0))
  const [ref, grown] = useGrow(n)
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label="Goal progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={n}
      className="h-1.5 overflow-hidden rounded-full bg-surface-3"
    >
      <div
        style={{ width: `${grown}%` }}
        className={cn(
          'h-full rounded-full transition-[width] duration-700 ease-out',
          achieved ? 'bg-positive' : 'bg-accent',
        )}
      />
    </div>
  )
}

/** Goals shown on Home; the header link goes to all of them. */
const HOME_GOALS = 3

/** Up to three active goals as compact rows (no ring), an "All goals" header link, or an empty state. */
export function GoalsCard() {
  const { space } = useSpace()
  const q = useGoals(space.id)
  if (q.isPending) return <Skeleton className="h-32" />
  if (q.isError) return <Retry what="your goals" onRetry={() => void q.refetch()} />
  const allActive = q.data.filter((g) => !g.achievedAt)
  const active = allActive.slice(0, HOME_GOALS)
  return (
    <Card
      title="Goals"
      className="flex-1"
      action={
        <Button variant="ghost" size="sm" asChild className="-mr-2">
          <Link to="/s/$spaceId/goals" params={{ spaceId: space.id }}>
            All goals
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        </Button>
      }
    >
      {active.length === 0 ? (
        <div className="flex flex-col items-start gap-3" data-testid="goals-empty">
          <p className="text-sm text-label-secondary">Set a target and watch your progress here.</p>
          <Button size="sm" asChild>
            <Link to="/s/$spaceId/goals/new" params={{ spaceId: space.id }}>
              Add goal
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="goals-list">
          {active.map((g) => (
            <li key={g.id}>
              <Link
                to="/s/$spaceId/goals/$id"
                params={{ spaceId: space.id, id: g.id as string }}
                className="flex flex-col gap-1"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <Target aria-hidden className="size-4 shrink-0 text-accent" />
                    <span className="truncate">
                      {g.icon} {g.name}
                    </span>
                    {g.currency && g.currency !== space.baseCurrency ? (
                      <span
                        title={`In ${g.currency}, not your main currency (${space.baseCurrency})`}
                        className="shrink-0 rounded-full bg-surface-3 px-2 text-xs text-label-secondary"
                      >
                        {g.currency}
                      </span>
                    ) : null}
                  </span>
                  <span className="tabular text-sm text-label-secondary">
                    {Math.round(Number(g.progressPct) || 0)}%
                  </span>
                </span>
                <GoalBar pct={g.progressPct} achieved={false} />
                <span className="text-sm text-label-secondary">
                  <Amount value={g.progress ?? '0'} currency={g.currency ?? ''} /> of{' '}
                  <Amount value={g.targetAmount ?? '0'} currency={g.currency ?? ''} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
