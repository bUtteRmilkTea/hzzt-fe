// biome-ignore-all lint/plugin: fixtures only
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { setMedia } from '../../../test/matchMedia'
import { BASE, makeAuthedHandlers } from '../../../test/msw/api'
import { assetList, summary } from '../../../test/msw/assets'
import { list, metas } from '../../../test/msw/investments'
import { server } from '../../../test/msw/server'
import { bank, cash, walletList } from '../../../test/msw/wallets'
import { renderApp } from '../../../test/renderApp'
import { changeTone, monthLabel, visibleComponents } from './recap'

const month = (over: Record<string, unknown> = {}) => ({
  month: '2026-10',
  asOf: '2026-10-31',
  netWorth: '1100.00',
  changeAmount: '100.00',
  changePct: '10.00',
  cash: '600.00',
  investments: '500.00',
  fixedAssets: '0.00',
  receivables: '0.00',
  liabilities: '0.00',
  assets: '1100.00',
  ...over,
})

describe('recap helpers', () => {
  it('labels a month in UTC', () => {
    expect(monthLabel('2026-10')).toBe('Oct 2026')
    expect(monthLabel('2026-01')).toBe('Jan 2026')
    expect(monthLabel('bad')).toBe('bad')
  })

  it('reads the tone from the server amount, and nothing for the first month', () => {
    expect(changeTone({ changeAmount: '5.00' })).toBe('up')
    expect(changeTone({ changeAmount: '-5.00' })).toBe('down')
    expect(changeTone({ changeAmount: '0.00' })).toBe('flat')
    expect(changeTone({ changeAmount: null })).toBeNull()
  })

  it('leaves empty lines out, and shows cash only for a cash-only space', () => {
    const m = { ...month(), live: false } as Parameters<typeof visibleComponents>[0]
    expect(visibleComponents(m, false).map((c) => c.key)).toEqual(['cash', 'investments'])
    expect(visibleComponents(m, true).map((c) => c.key)).toEqual(['cash'])
  })
})

describe('monthly recap page', () => {
  const install = (months: object[]) => {
    server.use(...makeAuthedHandlers())
    server.use(
      http.get(`${BASE}/investment-types`, () => HttpResponse.json(metas)),
      http.get(`${BASE}/spaces/s-1/wallets`, () => HttpResponse.json(walletList([cash, bank]))),
      http.get(`${BASE}/spaces/s-1/investments`, () => HttpResponse.json(list([]))),
      http.get(`${BASE}/spaces/s-1/net-worth/summary`, () => HttpResponse.json(summary())),
      http.get(`${BASE}/spaces/s-1/manual-assets`, ({ request }) => {
        const kind = new URL(request.url).searchParams.get('kind') as 'FIXED_ASSET'
        return HttpResponse.json(assetList(kind, [], '0'))
      }),
      http.get(`${BASE}/spaces/s-1/net-worth/recap`, () =>
        HttpResponse.json({ currency: 'IDR', firstMonth: '', months }),
      ),
    )
  }

  it('lists months newest first with the server change, and opens the breakdown', async () => {
    install([
      month({
        month: '2026-11',
        asOf: '2026-11-18',
        netWorth: '1200.00',
        changeAmount: '100.00',
        live: true,
      }),
      month({ changeAmount: '-50.00', changePct: '-4.35', netWorth: '1100.00' }),
      month({ month: '2026-09', netWorth: '1150.00', changeAmount: null, changePct: null }),
    ])
    renderApp('/s/s-1/recap')
    const nov = await screen.findByTestId('recap-row-2026-11')
    expect(nov).toHaveTextContent('Nov 2026')
    expect(nov).toHaveTextContent('so far')
    expect(nov).toHaveTextContent('+IDR 100')
    expect(screen.getByTestId('recap-row-2026-10')).toHaveTextContent('-4.35%')
    expect(screen.getByTestId('recap-row-2026-09')).toHaveTextContent('First month')

    const oct = screen.getByTestId('recap-row-2026-10')
    const btn = within(oct).getByRole('button')
    expect(btn).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(btn)
    expect(btn).toHaveAttribute('aria-expanded', 'true')
    expect(within(oct).getByText('Investments')).toBeInTheDocument()
    expect(within(oct).queryByText('Fixed assets')).not.toBeInTheDocument()
  })

  it('shows a friendly empty state with a single month', async () => {
    install([month({ changeAmount: null, changePct: null, live: true })])
    renderApp('/s/s-1/recap')
    expect(await screen.findByTestId('recap-empty')).toBeInTheDocument()
  })

  it('is reached from the Assets page', async () => {
    install([])
    const user = userEvent.setup()
    const { router } = renderApp('/s/s-1/assets')
    await user.click(await screen.findByTestId('recap-link'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/s/s-1/recap'))
  })

  it('has a Recap item in the top navigation', async () => {
    setMedia({ desktop: true, wide: true })
    try {
      install([])
      renderApp('/s/s-1/recap')
      expect((await screen.findAllByRole('link', { name: 'Recap' })).length).toBeGreaterThan(0)
    } finally {
      setMedia({ desktop: false, wide: false })
    }
  })
})
