import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { BookingsPage } from './BookingsPage'
import { jsonResponse } from './test/offerFixture'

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
