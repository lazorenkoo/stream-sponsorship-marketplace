import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CounterOfferForm } from './CounterOfferForm'
import { jsonResponse, offerFixture } from './test/offerFixture'

it.each([401, 409])('reports a %s response to the offer page instead of retrying obsolete terms', async status => {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/catalog/placements/placement-one') return jsonResponse({ id: 'placement-one', channelId: 'channel-one',
      negotiable: false, minimumPrice: 125.5, currency: 'USD', durationSeconds: 60, zone: null })
    if (path.includes('/reservations?')) return jsonResponse({ reservations: [], nextCursor: null })
    if (path.includes('/hours?')) return jsonResponse([])
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    return jsonResponse({}, status)
  }))
  const conflict = vi.fn(), expired = vi.fn(), saved = vi.fn(), busy = vi.fn()
  const user = userEvent.setup()
  render(<CounterOfferForm offer={offerFixture} close={vi.fn()} onSaved={saved} onBusy={busy} onConflict={conflict} onExpired={expired} />)
  const send = await screen.findByRole('button', { name: 'Send revised offer' })
  await waitFor(() => expect(send.matches(':disabled')).toBe(false))
  fireEvent.submit(send.closest('form')!)
  await waitFor(() => expect(status === 409 ? conflict : expired).toHaveBeenCalledOnce())
  expect(saved).not.toHaveBeenCalled()
  expect(status === 409 ? expired : conflict).not.toHaveBeenCalled()
  expect(busy).toHaveBeenLastCalledWith(false)
})

it('previews negotiated price and duration changes before sending the same terms', async () => {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/catalog/placements/placement-one') return jsonResponse({ id: 'placement-one', channelId: 'channel-one',
      negotiable: true, minimumPrice: 10, currency: 'USD', durationSeconds: 60, zone: null })
    if (path.includes('/reservations?')) return jsonResponse({ reservations: [], nextCursor: null })
    if (path.includes('/hours?')) return jsonResponse([])
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    if (init?.method === 'POST') return jsonResponse(offerFixture)
    throw new Error('Unexpected request: ' + path)
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  const saved = vi.fn()
  render(<CounterOfferForm offer={offerFixture} close={vi.fn()} onSaved={saved} onBusy={vi.fn()} onConflict={vi.fn()} onExpired={vi.fn()} />)
  const price = await screen.findByLabelText('Price (USD)')
  await user.clear(price)
  await user.type(price, '250')
  fireEvent.change(screen.getByLabelText('Duration (seconds)'), { target: { value: '120' } })
  await screen.findByText('Changed from previous revision: Price, Duration')
  const send = screen.getByRole('button', { name: 'Send revised offer' })
  await waitFor(() => expect(send.matches(':disabled')).toBe(false))
  await user.click(send)
  await waitFor(() => expect(saved).toHaveBeenCalledOnce())
  const write = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(JSON.parse(write[1]!.body as string).terms).toMatchObject({ price: '250', durationSeconds: 120 })
})
