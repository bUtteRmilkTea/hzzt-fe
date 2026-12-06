// biome-ignore-all lint/plugin: fixtures only
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { BASE, errorEnvelope, makeAuthedHandlers } from '../../../test/msw/api'
import { house } from '../../../test/msw/assets'
import { server } from '../../../test/msw/server'
import { renderApp } from '../../../test/renderApp'
import { buildTxBody, salePreview, txProblem } from './transactions'

const A = `${BASE}/spaces/s-1/manual-assets`

const base = { kind: 'BUY', occurredOn: '2026-11-20', amount: '', valueSold: '', note: '' } as const

describe('transaction form logic', () => {
  it('needs a date and an amount; a purchase must be above zero, a sale may be a gift', () => {
    expect(txProblem({ ...base, occurredOn: '' }, 'IDR', '1000')).toMatch(/date/)
    expect(txProblem(base, 'IDR', '1000')).toMatch(/paid/)
    expect(txProblem({ ...base, amount: '0' }, 'IDR', '1000')).toMatch(/paid/)
    expect(txProblem({ ...base, amount: '500' }, 'IDR', '1000')).toBeNull()
    const sell = { ...base, kind: 'SELL', valueSold: '100' } as const
    expect(txProblem({ ...sell, amount: '0' }, 'IDR', '1000')).toBeNull()
    expect(txProblem({ ...sell, amount: '' }, 'IDR', '1000')).toMatch(/received/)
  })

  it('a sale needs a value sold, no more than the value', () => {
    const sell = { ...base, kind: 'SELL', amount: '10' } as const
    expect(txProblem({ ...sell, valueSold: '' }, 'IDR', '1000')).toMatch(/how much/)
    expect(txProblem({ ...sell, valueSold: '0' }, 'IDR', '1000')).toMatch(/how much/)
    expect(txProblem({ ...sell, valueSold: '1001' }, 'IDR', '1000')).toMatch(/more than/)
    expect(txProblem({ ...sell, valueSold: '1000' }, 'IDR', '1000')).toBeNull()
  })

  it('builds the body: valueSold only for a sale, note only when typed, amounts normalised', () => {
    expect(buildTxBody({ ...base, amount: '1,500' }, 'USD', '1000')).toEqual({
      kind: 'BUY',
      occurredOn: '2026-11-20',
      amount: '1500.00',
    })
    expect(
      buildTxBody(
        { ...base, kind: 'SELL', amount: '900', valueSold: '300', note: ' hi ' },
        'IDR',
        '1000',
      ),
    ).toEqual({
      kind: 'SELL',
      occurredOn: '2026-11-20',
      amount: '900',
      valueSold: '300',
      note: 'hi',
    })
    expect(buildTxBody(base, 'USD', '1000')).toBeNull()
  })

  it('previews the gain: proportional cost, all of it for a full sale', () => {
    expect(salePreview('1500', '2000', '1000', '1200')).toEqual({
      costRemoved: '750.00',
      gain: '450.00',
    })
    expect(salePreview('1500', '2000', '2000', '1000')).toEqual({
      costRemoved: '1500.00',
      gain: '-500.00',
    })
    expect(salePreview('1500', '2000', '2001', '1')).toBeNull()
    expect(salePreview('1500', '0', '1', '1')).toBeNull()
  })
})

const fixed = {
  ...house,
  costBasis: '40000000',
  unrealizedGain: '10000000',
  realizedGain: '0',
}

const tx = (over: Record<string, unknown> = {}) => ({
  id: 't-1',
  kind: 'BUY',
  occurredOn: '2026-11-01',
  amount: '2000000',
  valueSold: null,
  costRemoved: null,
  realizedGain: null,
  note: null,
  createdAt: '2026-11-01T00:00:00Z',
  canDelete: true,
  ...over,
})

describe('fixed asset purchases and sales', () => {
  const install = (items: object[] = [], posted: object[] = []) => {
    server.use(...makeAuthedHandlers())
    server.use(
      http.get(`${A}/a-2`, () => HttpResponse.json(fixed)),
      http.get(`${A}/a-2/transactions`, () => HttpResponse.json({ currency: 'IDR', items })),
      http.post(`${A}/a-2/transactions`, async ({ request }) => {
        posted.push((await request.json()) as object)
        return HttpResponse.json({ transaction: tx(), asset: fixed }, { status: 201 })
      }),
    )
  }

  it('shows cost and gains of a fixed asset only', async () => {
    install()
    renderApp('/s/s-1/assets/a-2')
    const gains = await screen.findByTestId('asset-gains')
    expect(gains).toHaveTextContent('IDR 40,000,000')
    expect(gains).toHaveTextContent('+IDR 10,000,000')
    expect(gains).not.toHaveTextContent('Realised')
  })

  it('lists them, with the gain of a sale and a delete on the newest only', async () => {
    install([
      tx({
        id: 't-2',
        kind: 'SELL',
        occurredOn: '2026-11-20',
        amount: '1200000',
        valueSold: '1000000',
        realizedGain: '450000',
      }),
      tx({ canDelete: false }),
    ])
    renderApp('/s/s-1/assets/a-2')
    const sale = await screen.findByTestId('asset-tx-t-2')
    expect(sale).toHaveTextContent('Sale')
    expect(sale).toHaveTextContent('+IDR 450,000 gain')
    expect(within(sale).getByRole('button', { name: /Delete the sale/ })).toBeInTheDocument()
    expect(within(screen.getByTestId('asset-tx-t-1')).queryByRole('button')).not.toBeInTheDocument()
  })

  it('records a purchase', async () => {
    const posted: object[] = []
    install([], posted)
    const user = userEvent.setup()
    renderApp('/s/s-1/assets/a-2')
    await user.click(await screen.findByRole('button', { name: 'Record purchase' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText(/Amount paid/), '2500000')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(posted).toHaveLength(1))
    expect(posted[0]).toMatchObject({ kind: 'BUY', amount: '2500000' })
    expect(posted[0]).not.toHaveProperty('valueSold')
  })

  it('records a sale with Sell all and a gain preview, and sends valueSold', async () => {
    const posted: object[] = []
    install([], posted)
    const user = userEvent.setup()
    renderApp('/s/s-1/assets/a-2')
    await user.click(await screen.findByRole('button', { name: 'Record sale' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Amount received/), '60000000')
    await user.click(within(dialog).getByRole('button', { name: /Sell all/ }))
    expect(await within(dialog).findByTestId('sale-preview')).toHaveTextContent(
      'Gain of about +IDR 20,000,000',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(posted).toHaveLength(1))
    expect(posted[0]).toMatchObject({ kind: 'SELL', amount: '60000000', valueSold: '50000000' })
  })

  it('keeps the sheet open and shows the server error', async () => {
    install()
    server.use(
      http.post(`${A}/a-2/transactions`, () =>
        HttpResponse.json(
          errorEnvelope('SELL_EXCEEDS_VALUE', 'The value sold is more than the asset is worth'),
          { status: 422 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/assets/a-2')
    await user.click(await screen.findByRole('button', { name: 'Record sale' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Amount received/), '1')
    await user.type(within(dialog).getByLabelText(/Value sold/), '100')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
  })

  it('deletes the newest transaction after a confirm', async () => {
    const deleted = vi.fn()
    install([tx()])
    server.use(
      http.delete(`${A}/a-2/transactions/t-1`, () => {
        deleted()
        return HttpResponse.json(fixed)
      }),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/assets/a-2')
    await user.click(await screen.findByRole('button', { name: /Delete the purchase/ }))
    const confirm = await screen.findByRole('dialog', { name: 'Delete this purchase?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(deleted).toHaveBeenCalled())
  })

  it('is not offered for debts', async () => {
    server.use(...makeAuthedHandlers())
    server.use(
      http.get(`${A}/a-1`, () =>
        HttpResponse.json({
          id: 'a-1',
          kind: 'LIABILITY',
          name: 'Loan',
          currency: 'IDR',
          currentValue: '500',
          history: [],
        }),
      ),
    )
    renderApp('/s/s-1/assets/a-1')
    await screen.findByTestId('asset-value')
    expect(screen.queryByTestId('asset-tx-actions')).not.toBeInTheDocument()
    expect(screen.queryByTestId('asset-transactions')).not.toBeInTheDocument()
    expect(screen.queryByTestId('asset-gains')).not.toBeInTheDocument()
  })
})
