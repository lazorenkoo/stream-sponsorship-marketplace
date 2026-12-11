import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { OffersPage } from './OffersPage'
import { jsonResponse, offerFixture } from './test/offerFixture'

it('removes loaded offers and actions when the session expires while loading another page', async () => {
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(jsonResponse(Array.from({ length: 21 }, (_, index) => ({ ...offerFixture, id: 'offer-' + index }))))
    .mockResolvedValueOnce(jsonResponse({}, 401)))
  const user = userEvent.setup()
  render(<OffersPage />)
  await user.click(await screen.findByRole('button', { name: 'Show more' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryAllByRole('heading', { name: 'Lower banner' })).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})

it('returns to sign-in instead of retrying an offer action with an expired session', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse([offerFixture]))
    .mockResolvedValueOnce(jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' }))
    .mockResolvedValueOnce(jsonResponse({}, 401)))
  const user = userEvent.setup()
  render(<OffersPage />)
  await user.click(await screen.findByRole('button', { name: 'Decline' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByRole('heading', { name: 'Lower banner' })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})
