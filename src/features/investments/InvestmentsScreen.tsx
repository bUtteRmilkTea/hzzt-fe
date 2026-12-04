import { Link } from '@tanstack/react-router'
import { Mail, Plus, Wallet as WalletIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { useAccountNames } from '@/shared/api/investmentAccounts'
import { PieChart } from '@/shared/charts'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Skeleton } from '@/shared/ui/Skeleton'
import { SplitSwitch } from '@/shared/ui/SplitSwitch'
import { Switch } from '@/shared/ui/Switch'
import { TwoColumn } from '@/shared/ui/TwoColumn'
import { useSplitMode } from '@/shared/ui/useSplitMode'
import { WarningsStrip } from '@/shared/ui/WarningsStrip'
import { CategoryPanel } from './CategoryPanel'
import { useInvestments, useInvestmentTypes } from './hooks'
import { PortfolioLine } from './PortfolioLine'
import { TypedPriceNote } from './priceSource'
import { categorySlices, groupInvestments, unionSlices } from './valuation'
import { useWrapperTargets } from './wrappers'

export function InvestmentsScreen() {
  const { space } = useSpace()
  const list = useInvestments(space.id)
  const types = useInvestmentTypes()
  const targets = useWrapperTargets(space.id)
  const accountNames = useAccountNames(space.id)
  const [showTraded, setShowTradedState] = useState(() => {
    try {
      return sessionStorage.getItem('investments-show-traded') === '1'
    } catch {
      return false
    }
  })
  const setShowTraded = (v: boolean) => {
    setShowTradedState(v)
    try {
      sessionStorage.setItem('investments-show-traded', v ? '1' : '0')
    } catch {
      // The choice just isn't remembered.
    }
  }
  const visibleItems = useMemo(
    () => (list.data?.items ?? []).filter((i) => showTraded || Number(i.quantity ?? 0) !== 0),
    [list.data, showTraded],
  )
  const groups = useMemo(
    () => groupInvestments(visibleItems, accountNames),
    [visibleItems, accountNames],
  )
  const [mode, setMode] = useSplitMode('investments-pie-mode')
  const label = (assetType: string) =>
    types.data?.find((t) => t.assetType === assetType)?.label ?? assetType
  const pieSlices =
    mode === 'class'
      ? categorySlices(list.data?.items ?? [], label)
      : unionSlices(list.data?.items ?? [], accountNames)

  const panel = (g: (typeof groups)[number]) => (
    <CategoryPanel
      key={g.key}
      group={g}
      label={label(g.assetType)}
      spaceId={space.id}
      targets={targets.data?.items ?? []}
    />
  )

  return (
    <Page>
      <PageHeader title="Investments" />

      {list.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-24" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : list.isError ? (
        <EmptyState
          title="Couldn't load your investments"
          action={<Button onClick={() => void list.refetch()}>Try again</Button>}
        />
      ) : (
        <>
          <Card data-testid="portfolio-summary" className="flex flex-col gap-6">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-label-secondary">Portfolio value</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" asChild>
                    <Link to="/s/$spaceId/investment-accounts" params={{ spaceId: space.id }}>
                      <WalletIcon aria-hidden className="size-4" />
                      Accounts
                    </Link>
                  </Button>
                  <Button variant="secondary" size="sm" asChild>
                    <Link to="/inbox" aria-label="Inbox, shared invitations">
                      <Mail aria-hidden className="size-4" />
                      Invitations
                    </Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/s/$spaceId/investments/new" params={{ spaceId: space.id }}>
                      <Plus aria-hidden className="size-4" />
                      Add
                    </Link>
                  </Button>
                </div>
              </div>
              <p className="text-3xl font-medium">
                <Amount
                  animate
                  value={list.data.summary.totalValue}
                  currency={list.data.summary.currency || space.baseCurrency}
                />
              </p>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-label-secondary">
                <span data-testid="portfolio-pl" className="font-medium">
                  <Amount
                    value={list.data.summary.unrealizedPl}
                    currency={list.data.summary.currency || space.baseCurrency}
                    tone="auto"
                    signDisplay="always"
                  />
                  {list.data.summary.unrealizedPlPct !== null ? (
                    <> ({list.data.summary.unrealizedPlPct}%)</>
                  ) : null}
                </span>
                <span>
                  Cost{' '}
                  <Amount
                    value={list.data.summary.totalCost}
                    currency={list.data.summary.currency || space.baseCurrency}
                  />
                </span>
              </p>
              <TypedPriceNote items={list.data.items} />
            </div>
            <div
              data-testid="portfolio-halves"
              className="grid items-start gap-6 lg:grid-cols-2 lg:gap-10"
            >
              <PortfolioLine currency={list.data.summary.currency || space.baseCurrency} />
              {pieSlices.length > 0 ? (
                <section
                  aria-label="Portfolio split"
                  data-testid="portfolio-pie"
                  className="flex min-w-0 flex-col gap-3"
                >
                  <SplitSwitch value={mode} onValueChange={setMode} />
                  <PieChart
                    key={mode}
                    donut
                    draw
                    layout="row"
                    size={128}
                    slices={pieSlices}
                    {...(pieSlices.length > 6 ? { legendMaxHeight: 320 } : {})}
                    currency={list.data.summary.currency || space.baseCurrency}
                    label={
                      mode === 'class'
                        ? 'Portfolio split by asset class'
                        : 'Portfolio split by investment'
                    }
                  />
                </section>
              ) : null}
            </div>
          </Card>
          <WarningsStrip warnings={list.data.summary.warnings} />

          {list.data.items.length === 0 ? (
            <EmptyState
              title="No investments yet"
              description="Track crypto, stocks, funds and ETFs in one place."
              action={
                <Button asChild>
                  <Link to="/s/$spaceId/investments/new" params={{ spaceId: space.id }}>
                    Add investment
                  </Link>
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex items-center justify-between px-1">
                <span>Show all traded assets</span>
                <Switch
                  aria-label="Show all traded assets"
                  checked={showTraded}
                  onCheckedChange={setShowTraded}
                />
              </div>
              <TwoColumn
                left={groups.filter((_, i) => i % 2 === 0).map((g) => panel(g))}
                right={groups.filter((_, i) => i % 2 === 1).map((g) => panel(g))}
              />
            </>
          )}
        </>
      )}
    </Page>
  )
}
