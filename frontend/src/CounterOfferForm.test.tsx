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
