import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { BookingsPage } from './BookingsPage'
import { jsonResponse } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('reloads a conflicted cancellation and shows its current cancellation reason', async () => {
  let reads = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/bookings/booking') return jsonResponse(++reads === 1 ? booking : { ...booking, status: 'CANCELLED', version: 1 })
    if (path.endsWith('/cancellation')) return jsonResponse({ actorRole: 'STREAMER', reason: 'Channel schedule changed', cancelledAt: '2027-01-01T10:00:00Z' })
    if (path.startsWith('/api/offers/')) return jsonResponse([])
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    return jsonResponse({}, 409)
  }))
  const user = userEvent.setup()
  render(<BookingsPage id="booking" />)
  await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
  await user.type(screen.getByLabelText('Cancellation reason'), 'New plans')
  await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }))
  await screen.findByRole('button', { name: 'Reload booking' })
  expect((screen.getByRole('button', { name: 'Confirm cancellation' }) as HTMLButtonElement).disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Reload booking' }))
  await screen.findByText('Channel schedule changed')
  expect(screen.queryByRole('button', { name: 'Cancel booking' })).toBeNull()
})

it('preserves a shared booking status when opening booking details', async () => {
  window.history.replaceState(null, '', '/bookings?status=BOOKED')
  const fetch = vi.fn(async (_path: string) => jsonResponse({ bookings: [booking], nextCursor: null }))
  vi.stubGlobal('fetch', fetch)
  render(<BookingsPage />)
  const link = await screen.findByRole('link', { name: 'View booking' })
  expect(link.getAttribute('href')).toBe('/bookings/booking?status=BOOKED')
  expect(fetch.mock.calls[0][0]).toContain('status=BOOKED')
})

it('returns from a booking to the same status-filtered inbox', () => {
  window.history.replaceState(null, '', '/bookings/booking?status=CANCELLED')
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 404)))
  render(<BookingsPage id="booking" />)
  expect(screen.getByRole('link', { name: /All bookings/ }).getAttribute('href')).toBe('/bookings?status=CANCELLED')
})

const booking = { id: 'booking', offerId: 'offer', revision: 0, channelId: 'channel', channelName: 'Demo channel',
  placementTitle: 'Private banner', status: 'BOOKED', version: 0,
  window: { startsAt: '2027-01-15T12:00:00Z', endsAt: '2027-01-15T12:01:00Z', rectangle: { x: 0, y: 0, width: 1000, height: 1000 } } }

it('clears loaded reservations when the next page requires sign-in', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ bookings: [booking], nextCursor: 'next-page' }))
    .mockResolvedValueOnce(jsonResponse({}, 401)))
  const user = userEvent.setup()
  render(<BookingsPage />)
  await user.click(await screen.findByRole('button', { name: 'Show more' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByRole('heading', { name: 'Private banner' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})

it('clears the private agreement when cancellation discovers an expired session', async () => {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/bookings/booking') return jsonResponse(booking)
    if (path.startsWith('/api/offers/offer/revisions?')) return jsonResponse([])
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    return jsonResponse({}, 401)
  }))
  const user = userEvent.setup()
  render(<BookingsPage id="booking" />)
  await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
  await user.type(screen.getByLabelText('Cancellation reason'), 'Schedule changed')
  await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByRole('heading', { name: 'Private banner' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Agreed terms' })).toBeNull()
})
