// biome-ignore-all lint/plugin: fixtures only
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { BASE, makeAuthedHandlers } from '../../../test/msw/api'
import { server } from '../../../test/msw/server'
import { renderApp } from '../../../test/renderApp'

const walletInv = {
  participantId: 'pw-1',
  ownerName: 'Alice',
  sharePct: '50.00',
  invitedAt: '2026-11-02T10:00:00Z',
  wallet: { name: 'Household', icon: '🏠', currency: 'IDR' },
}
const accountInv = {
  participantId: 'pa-1',
  ownerName: 'Bob',
  sharePct: '30.00',
  account: { name: 'Bybit', kind: 'EXCHANGE' },
}

beforeEach(() => {
  server.use(...makeAuthedHandlers())
  // Later `use` calls win over earlier ones, so these replace the empty defaults.
  server.use(
    http.get(`${BASE}/me/shared-wallet-invitations`, () => HttpResponse.json([walletInv])),
    http.get(`${BASE}/me/shared-investment-account-invitations`, () =>
      HttpResponse.json([accountInv]),
    ),
  )
})

describe('inbox', () => {
  it('shows the count on the navbar icon and both kinds in their own panel', async () => {
    renderApp('/inbox')
    const wallets = await screen.findByRole('region', { name: 'Wallets' })
    expect(await within(wallets).findByText('Household')).toBeInTheDocument()
    const investments = screen.getByRole('region', { name: 'Investments' })
    expect(await within(investments).findByText('Bybit')).toBeInTheDocument()
    expect(within(wallets).queryByText('Bybit')).not.toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Inbox, 2 waiting' })).toBeInTheDocument()
  })

  it('opens the detail and joins into the chosen space', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/me/shared-wallet-invitations/pw-1/accept`, async ({ request }) => {
        body = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user = userEvent.setup()
    renderApp('/inbox')
    await user.click(await screen.findByRole('button', { name: /Household/ }))
    expect(await screen.findByText('Join a shared wallet?')).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('50.00%')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Join' }))
    await waitFor(() => expect(body).toEqual({ spaceId: 's-1' }))
  })

  it('declines an investment account invitation', async () => {
    const declined = vi.fn()
    server.use(
      http.post(`${BASE}/me/shared-investment-account-invitations/pa-1/decline`, () => {
        declined()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user = userEvent.setup()
    renderApp('/inbox')
    await user.click(await screen.findByRole('button', { name: /Bybit/ }))
    await user.click(await screen.findByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(declined).toHaveBeenCalled())
  })
})
