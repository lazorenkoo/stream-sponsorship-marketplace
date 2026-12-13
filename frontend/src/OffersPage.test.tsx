import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { OffersPage } from './OffersPage'
import { jsonResponse, offerFixture } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('restores a shared offer status and preserves the campaign when changing filters', async () => {
  window.history.replaceState(null, '', '/offers?campaign=campaign-one&status=PENDING')
  const fetch = vi.fn(async (_path: string) => jsonResponse([]))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<OffersPage />)
  await screen.findByText('No offers match this status.')
  expect(fetch.mock.calls[0][0]).toContain('status=PENDING')
  expect(fetch.mock.calls[0][0]).toContain('campaignId=campaign-one')
  await user.selectOptions(screen.getByLabelText('Status'), 'ACCEPTED')
  expect(new URLSearchParams(window.location.search).get('status')).toBe('ACCEPTED')
  expect(new URLSearchParams(window.location.search).get('campaign')).toBe('campaign-one')
})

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
