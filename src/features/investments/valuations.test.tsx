// biome-ignore-all lint/plugin: fixtures only
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { BASE, makeAuthedHandlers } from '../../../test/msw/api'
import { btc, valuation } from '../../../test/msw/investments'
import { server } from '../../../test/msw/server'
import { renderApp } from '../../../test/renderApp'
import { buildBody, cleanNav, pnlPreview, signedPnl } from './valuationEntry'

const I = `${BASE}/spaces/s-1/investments`

describe('valuation entry helpers', () => {
  it('cleans a NAV, and refuses anything else', () => {
    expect(cleanNav('1,534.20')).toBe('1534.20')
    expect(cleanNav(' 12 ')).toBe('12')
    expect(cleanNav('1.123456789')).toBeNull()
    expect(cleanNav('-1')).toBeNull()
    expect(cleanNav('abc')).toBeNull()
    expect(cleanNav('')).toBeNull()
  })

  it('signs a PnL by the profit/loss switch, never negative zero', () => {
    expect(signedPnl('300', false, 'USD')).toBe('300.00')
    expect(signedPnl('300', true, 'USD')).toBe('-300.00')
    expect(signedPnl('0', true, 'USD')).toBe('0.00')
    expect(signedPnl('1,250,000', true, 'IDR')).toBe('-1250000')
    expect(signedPnl('', false, 'USD')).toBeNull()
    expect(signedPnl('x', false, 'USD')).toBeNull()
  })

  it('sends exactly one of nav or pnl, with the note only when typed', () => {
    const base = { asOf: '2026-10-31', nav: '', pnl: '', loss: false, note: '' }
    expect(buildBody({ ...base, mode: 'NAV', nav: '110' }, 'USD')).toEqual({
      asOf: '2026-10-31',
      nav: '110',
    })
    expect(buildBody({ ...base, mode: 'PNL', pnl: '50', note: ' hi ' }, 'USD')).toEqual({
      asOf: '2026-10-31',
      pnl: '50.00',
      note: 'hi',
    })
    expect(buildBody({ ...base, mode: 'PNL', pnl: '' }, 'USD')).toBeNull()
    expect(buildBody({ ...base, mode: 'NAV', nav: '' }, 'USD')).toBeNull()
    expect(buildBody({ ...base, mode: 'NAV', nav: '1', asOf: '' }, 'USD')).toBeNull()
  })

  it('previews value and percent, and nothing for a loss bigger than the cost', () => {
    expect(pnlPreview('1000', '250')).toEqual({ value: '1250.00', pct: '25.00' })
    expect(pnlPreview('1000', '-300')).toEqual({ value: '700.00', pct: '-30.00' })
    expect(pnlPreview('1000', '-1000.01')).toBeNull()
    expect(pnlPreview('', '5')).toBeNull()
    expect(pnlPreview('0', '5')).toEqual({ value: '5.00', pct: null })
  })
})

const fund = {
  ...btc,
  id: 'i-5',
  name: 'Growth fund',
  assetType: 'MUTUAL_FUND',
  symbol: undefined,
  priceMode: 'MANUAL',
  quoteCurrency: 'USD',
  quantity: '10',
  avgBuyPrice: '100',
  details: { fundType: 'EQUITY' } as never,
  valuation: valuation({
    costBasis: '1000',
    marketValue: '1100',
    unrealizedPl: '100',
    priceSource: 'MANUAL',
    base: null,
  }),
  totalValuation: valuation({
    costBasis: '1000',
    marketValue: '1100',
    unrealizedPl: '100',
    priceSource: 'MANUAL',
    base: null,
  }),
}

const row = (over: Record<string, unknown> = {}) => ({
  id: 'v-1',
  asOf: '2026-10-31',
  nav: '110',
  quantity: '10',
  costBasis: '1000.00',
  value: '1100.00',
  note: null,
  createdAt: '2026-11-01T00:00:00Z',
  entryMode: 'NAV',
  pnlInput: null,
  pnl: '100.00',
  pnlPct: '10.00',
  changeFromPrevious: null,
  isLatest: true,
  base: null,
  ...over,
})

describe('mutual fund recorded values', () => {
  const install = (items: object[], posted: object[] = []) => {
    server.use(...makeAuthedHandlers())
    server.use(
      http.get(`${I}/i-5`, () => HttpResponse.json(fund)),
      http.get(`${I}/i-5/valuations`, () =>
        HttpResponse.json({ currency: 'USD', items, lastValuationAt: null }),
      ),
      http.post(`${I}/i-5/valuations`, async ({ request }) => {
        posted.push((await request.json()) as object)
        return HttpResponse.json(row(), { status: 201 })
      }),
    )
  }

  it('lists the entries with their PnL and how each was entered', async () => {
    install([
      row({
        id: 'v-2',
        asOf: '2026-11-30',
        entryMode: 'PNL',
        pnlInput: '250.00',
        value: '1250.00',
        pnl: '250.00',
        pnlPct: '25.00',
      }),
      row({ isLatest: false }),
    ])
    renderApp('/s/s-1/investments/i-5')
    const latest = await screen.findByTestId('valuation-2026-11-30')
    expect(latest).toHaveTextContent('latest')
    expect(latest).toHaveTextContent('PnL entered')
    expect(latest).toHaveTextContent('+$250.00 (+25.00%)')
    expect(screen.getByTestId('valuation-2026-10-31')).toHaveTextContent('NAV entered')
  })

  it('records a loss as a negative PnL, with a preview, and sends no nav', async () => {
    const posted: object[] = []
    install([], posted)
    const user = userEvent.setup()
    renderApp('/s/s-1/investments/i-5')
    await user.click(await screen.findByTestId('record-value'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('radio', { name: 'Total PnL' })).toBeChecked()
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()

    await user.click(within(dialog).getByRole('radio', { name: 'Loss' }))
    await user.type(within(dialog).getByLabelText(/Loss \(USD\)/), '300')
    expect(await within(dialog).findByTestId('pnl-preview')).toHaveTextContent('$700.00 (-30.00%)')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(posted).toHaveLength(1))
    expect(posted[0]).toMatchObject({ pnl: '-300.00' })
    expect(posted[0]).not.toHaveProperty('nav')
  })

  it('switches to NAV and sends only the nav', async () => {
    const posted: object[] = []
    install([], posted)
    const user = userEvent.setup()
    renderApp('/s/s-1/investments/i-5')
    await user.click(await screen.findByTestId('record-value'))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: 'NAV per unit' }))
    await user.type(within(dialog).getByLabelText(/NAV per unit \(USD\)/), '1,534.20')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(posted).toHaveLength(1))
    expect(posted[0]).toMatchObject({ nav: '1534.20' })
    expect(posted[0]).not.toHaveProperty('pnl')
  })

  it('shows a server error in the sheet and keeps it open', async () => {
    install([])
    server.use(
      http.post(`${I}/i-5/valuations`, () =>
        HttpResponse.json(
          {
            error: { code: 'PNL_NEEDS_POSITION', message: 'The fund holds no units', details: {} },
            requestId: 'r',
          },
          { status: 422 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/investments/i-5')
    await user.click(await screen.findByTestId('record-value'))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Profit \(USD\)/), '10')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
  })

  it('is not offered for other asset types', async () => {
    server.use(
      ...makeAuthedHandlers(),
      http.get(`${I}/i-1`, () => HttpResponse.json(btc)),
    )
    renderApp('/s/s-1/investments/i-1')
    await screen.findByTestId('valuation')
    expect(screen.queryByTestId('record-value')).not.toBeInTheDocument()
    expect(screen.queryByTestId('valuation-history')).not.toBeInTheDocument()
  })
})
