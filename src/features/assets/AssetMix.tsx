import type { CSSProperties } from 'react'
import { useNetWorthHistory } from '@/shared/api/networth'
import { donutGeometry } from '@/shared/charts/geometry'
import type { PieSlice } from '@/shared/charts/PieChart'
import { allocatePct } from '@/shared/charts/pct'
import { Decimal, toDecimal } from '@/shared/money'
import { useInView } from '@/shared/motion/useInView'
import { Amount } from '@/shared/ui/Amount'
import { cn } from '@/shared/ui/cn'

const RING = 200
const COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

/** Which history column carries each group, for its change over the last month. */
const HISTORY_FIELD = {
  cash: 'cash',
  investments: 'investments',
  fixed: 'fixedAssets',
  owed: 'receivables',
  debt: 'liabilities',
} as const

/** Percent change first to last, or null when there is nothing to compare against. */
function changePct(first: string | undefined, last: string | undefined): Decimal | null {
  if (first === undefined || last === undefined) return null
  const a = toDecimal(first)
  if (!a.greaterThan(0)) return null
  return toDecimal(last).minus(a).div(a).times(100)
}

function Change({ pct, goodWhenDown }: { pct: Decimal | null; goodWhenDown: boolean }) {
  if (pct === null) return <span className="text-label-tertiary">—</span>
  const rounded = pct.toDecimalPlaces(1)
  const up = rounded.greaterThan(0)
  const flat = rounded.isZero()
  const good = flat ? null : up !== goodWhenDown
  return (
    <span
      className={cn(
        'tabular',
        good === null ? 'text-label-secondary' : good ? 'text-positive' : 'text-negative',
      )}
    >
      {up ? '+' : ''}
      {rounded.toFixed(1)}%
    </span>
  )
}

/**
 * Where the money is: a thick donut with the total in its middle, and a plain list of the groups.
 * Each row has its share as a thin bar and how that group moved over the last month.
 */
export function AssetMix({
  slices,
  currency,
  spaceId,
}: {
  slices: readonly PieSlice[]
  currency: string
  spaceId: string
}) {
  const history = useNetWorthHistory(spaceId, '1M')
  const [viewRef, seen] = useInView(true)
  const pcts = allocatePct(slices.map((s) => s.amount))
  const total = slices.reduce((n, s) => n.plus(toDecimal(s.amount)), new Decimal(0))
  const outer = RING / 2 - 2
  const arcs = donutGeometry(slices, outer, outer * 0.62)
  const colorOf = (i: number) => COLORS[i % COLORS.length] as string
  const points = history.data?.points ?? []
  const first = points[0]
  const last = points.at(-1)
  const label = 'Share of gross total by asset group'

  return (
    <div
      ref={viewRef}
      data-inview={seen}
      data-testid="asset-mix"
      className="flex min-w-0 flex-col gap-4"
    >
      <h2 className="text-base font-medium">Share of gross total</h2>
      <div className="flex flex-col gap-5">
        <div className="relative mx-auto shrink-0" style={{ width: RING, height: RING }}>
          <svg width={RING} height={RING} role="img" aria-label={label} className="block">
            <title>{label}</title>
            <g transform={`translate(${RING / 2},${RING / 2})`}>
              {arcs.map((a, i) => (
                <path
                  key={a.key}
                  d={a.path}
                  data-slice={a.key}
                  aria-hidden
                  className="chart-slice"
                  style={
                    {
                      fill: colorOf(slices.findIndex((s) => s.key === a.key)),
                      stroke: 'var(--bg)',
                      strokeWidth: 1,
                      '--i': i,
                    } as CSSProperties
                  }
                />
              ))}
            </g>
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-label-secondary">Total</span>
            <span className="text-lg font-medium">
              <Amount value={total.toFixed()} currency={currency} compact />
            </span>
          </div>
        </div>
        <ul aria-label={`${label} legend`} className="flex min-w-0 flex-1 flex-col gap-3">
          {slices.map((s, i) => {
            const field = HISTORY_FIELD[s.key as keyof typeof HISTORY_FIELD]
            const pct = field && first && last ? changePct(first[field], last[field]) : null
            return (
              <li key={s.key} className="flex flex-col gap-1.5">
                <div className="flex items-baseline gap-2">
                  <span
                    aria-hidden
                    style={{ backgroundColor: colorOf(i) }}
                    className="size-2.5 shrink-0 self-center rounded-full"
                  />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <Amount value={s.amount} currency={currency} className="font-medium" />
                </div>
                <div aria-hidden className="h-1 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pcts[i]}%`, backgroundColor: colorOf(i) }}
                  />
                </div>
                <div className="flex items-center justify-between text-sm text-label-secondary">
                  <span className="tabular">{pcts[i]}%</span>
                  <span className="flex items-center gap-1.5">
                    <Change pct={pct} goodWhenDown={s.key === 'debt'} />
                    <span className="text-xs text-label-tertiary">last month</span>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="text-xs text-label-tertiary">
        Debt counts as its own slice. Net worth subtracts it.
      </p>
    </div>
  )
}
