// biome-ignore-all lint/plugin: fixtures only
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { BASE, makeAuthedHandlers } from '../../../test/msw/api'
import { server } from '../../../test/msw/server'
import { bank, walletList } from '../../../test/msw/wallets'
import { renderApp } from '../../../test/renderApp'
import { scheduleLabel } from './labels'

const P = `${BASE}/spaces/s-1/recurring-plans`
const W = `${BASE}/spaces/s-1/wallets`

const salary = {
  id: 'p-1',
  kind: 'INCOME',
  name: 'Salary',
  amount: '5000000',
  walletId: 'w-2',
  walletName: 'BCA',
  walletIcon: '🏦',
  walletCurrency: 'IDR',
  walletDeleted: false,
  categoryName: 'Salary',
  frequency: 'MONTHLY',
  dayOfMonth: 25,
  startDate: '2026-12-01',
  nextDueDate: '2026-12-25',
  status: 'ACTIVE',
  isActive: true,
  isDue: true,
  createdAt: '2026-12-01T00:00:00Z',
}

const rent = {
  ...salary,
  id: 'p-2',
  kind: 'EXPENSE',
  name: 'Rent',
  amount: '2000000',
  dayOfMonth: 1,
  nextDueDate: '2027-01-01',
  isDue: false,
  categoryName: undefined,
}

beforeEach(() => server.use(...makeAuthedHandlers()))

describe('schedule labels', () => {
  it('reads like a sentence', () => {
    expect(scheduleLabel({ frequency: 'MONTHLY', dayOfMonth: 25, startDate: '2026-12-01' })).toBe(
      'Every month on the 25th',
    )
    expect(scheduleLabel({ frequency: 'MONTHLY', dayOfMonth: 2, startDate: '2026-12-01' })).toBe(
      'Every month on the 2nd',
    )
    expect(scheduleLabel({ frequency: 'MONTHLY', dayOfMonth: 31, startDate: '2026-12-01' })).toBe(
      'Every month on the last day',
    )
    expect(scheduleLabel({ frequency: 'WEEKLY', startDate: '2026-12-02' })).toBe('Every Wednesday')
    expect(scheduleLabel({ frequency: 'YEARLY', startDate: '2026-03-15' })).toBe(
      'Every year on 15 Mar',
    )
  })
})

describe('recurring list', () => {
  it('puts what is due first, with Receive, Skip and Edit, and the rest under Scheduled', async () => {
    server.use(http.get(P, () => HttpResponse.json({ items: [salary, rent], dueCount: 1 })))
    renderApp('/s/s-1/recurring')
    const due = await screen.findByTestId('recurring-due')
    expect(within(due).getByText('Salary')).toBeInTheDocument()
    expect(within(due).getByRole('button', { name: 'Receive' })).toBeInTheDocument()
    expect(within(due).getByRole('button', { name: 'Skip' })).toBeInTheDocument()
    expect(within(due).getByText(/Into 🏦 BCA/)).toBeInTheDocument()
    const scheduled = screen.getByRole('region', { name: 'Scheduled' })
    expect(within(scheduled).getByText('Rent')).toBeInTheDocument()
    expect(within(scheduled).getByText(/From 🏦 BCA/)).toBeInTheDocument()
  })

  it('shows the empty state with its single action', async () => {
    renderApp('/s/s-1/recurring')
    expect(await screen.findByText('No recurring plans yet')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Add plan/ }).length).toBeGreaterThan(0)
  })

  it('confirming uses the plan amount unless it is changed', async () => {
    let body: Record<string, unknown> | undefined
    server.use(
      http.get(P, () => HttpResponse.json({ items: [salary], dueCount: 1 })),
      http.post(`${P}/p-1/confirm`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          plan: { ...salary, isDue: false, nextDueDate: '2027-01-25' },
          transactionId: 't-1',
        })
      }),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/recurring')
    await user.click(await screen.findByRole('button', { name: 'Receive' }))
    await user.click(await screen.findByRole('button', { name: 'Receive now' }))
    await waitFor(() => expect(body).toEqual({}))
  })

  it('skipping posts to the skip endpoint', async () => {
    const skipped = vi.fn()
    server.use(
      http.get(P, () => HttpResponse.json({ items: [salary], dueCount: 1 })),
      http.post(`${P}/p-1/skip`, () => {
        skipped()
        return HttpResponse.json({ ...salary, isDue: false, nextDueDate: '2027-01-25' })
      }),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/recurring')
    await user.click(await screen.findByRole('button', { name: 'Skip' }))
    await waitFor(() => expect(skipped).toHaveBeenCalledOnce())
  })

  it('shows the server reason when a confirm is refused', async () => {
    server.use(
      http.get(P, () => HttpResponse.json({ items: [salary], dueCount: 1 })),
      http.post(`${P}/p-1/confirm`, () =>
        HttpResponse.json(
          { error: { code: 'WALLET_NOT_FOUND', message: 'Wallet not found' }, requestId: 'r' },
          { status: 404 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/recurring')
    await user.click(await screen.findByRole('button', { name: 'Receive' }))
    await user.click(await screen.findByRole('button', { name: 'Receive now' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/wallet/i)
  })
})

describe('recurring form', () => {
  it('creates a monthly salary into a chosen wallet', async () => {
    let body: Record<string, unknown> = {}
    server.use(
      http.get(W, () => HttpResponse.json(walletList([bank]))),
      http.post(P, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(salary, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    const { router } = renderApp('/s/s-1/recurring/new')
    await user.type(await screen.findByLabelText('Name'), 'Salary')
    await screen.findByRole('option', { name: /BCA/ })
    await user.selectOptions(screen.getByLabelText('Receive into wallet'), 'w-2')
    for (const k of ['5', '0', '0'])
      await user.click(
        screen.getAllByRole('button', { name: new RegExp(`^${k}$`) })[0] as HTMLElement,
      )
    await user.selectOptions(screen.getByLabelText('Day of the month'), '25')
    await user.click(screen.getByRole('button', { name: 'Add plan' }))
    await waitFor(() =>
      expect(body).toMatchObject({
        kind: 'INCOME',
        name: 'Salary',
        walletId: 'w-2',
        frequency: 'MONTHLY',
        dayOfMonth: 25,
      }),
    )
    expect(body.amount).toBe('500')
    await waitFor(() => expect(router.state.location.pathname).toBe('/s/s-1/recurring'))
  })

  it('labels the wallet by direction and asks for a wallet before saving', async () => {
    const called = vi.fn()
    server.use(
      http.get(W, () => HttpResponse.json(walletList([bank]))),
      http.post(P, () => {
        called()
        return HttpResponse.json(salary, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/recurring/new')
    await user.click(await screen.findByRole('radio', { name: 'Expense' }))
    expect(screen.getByLabelText('Pay from wallet')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Name'), 'Rent')
    await user.click(screen.getByRole('button', { name: 'Add plan' }))
    // the empty option and the field error carry the same words
    expect(await screen.findAllByText('Choose a wallet')).toHaveLength(2)
    expect(called).not.toHaveBeenCalled()
  })

  it('editing sends null for a cleared end date and can pause the plan', async () => {
    const patches: Record<string, unknown>[] = []
    const withEnd = { ...salary, endDate: '2027-12-25' }
    server.use(
      http.get(W, () => HttpResponse.json(walletList([bank]))),
      http.get(P, () => HttpResponse.json({ items: [withEnd], dueCount: 0 })),
      http.patch(`${P}/p-1`, async ({ request }) => {
        patches.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json(withEnd)
      }),
    )
    const user = userEvent.setup()
    renderApp('/s/s-1/recurring/p-1')
    await user.click(await screen.findByRole('button', { name: 'Pause plan' }))
    await waitFor(() => expect(patches[0]).toEqual({ isActive: false }))
    await user.clear(screen.getByLabelText('Ends on (optional)'))
    await user.click(screen.getByRole('button', { name: 'Save plan' }))
    await waitFor(() => expect(patches[1]).toMatchObject({ endDate: null, name: 'Salary' }))
  })
})

describe('home due banner', () => {
  it('appears only when something is due', async () => {
    server.use(http.get(P, () => HttpResponse.json({ items: [salary], dueCount: 2 })))
    renderApp('/s/s-1')
    const link = await screen.findByRole('link', { name: /2 planned payments are due/ })
    expect(link).toHaveAttribute('href', '/s/s-1/recurring')
  })

  it('stays out of the way when nothing is due', async () => {
    renderApp('/s/s-1')
    await screen.findByTestId('home-grid')
    expect(screen.queryByText(/planned payment/)).not.toBeInTheDocument()
  })
})
