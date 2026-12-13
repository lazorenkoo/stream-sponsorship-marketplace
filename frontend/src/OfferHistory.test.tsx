import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { OfferHistory } from './OfferHistory'
import { jsonResponse } from './test/offerFixture'

it('compares adjacent revision terms and waits for earlier pages before claiming differences', async () => {
  const terms = { creativeId: 'original', price: 10, currency: 'USD', startsAt: '2027-01-15T14:00:00Z',
    durationSeconds: 60, advertisingCategory: 'gaming', rectangle: { x: 0, y: 0, width: 2000, height: 1000 } }
  const revisions = Array.from({ length: 11 }, (_, index) => ({ revision: 10 - index, proposedByRole: 'STREAMER',
    createdAt: '2027-01-01T10:00:00Z', terms: index === 0 ? { ...terms, price: 20, creativeId: 'replacement',
      durationSeconds: 120, rectangle: { ...terms.rectangle, x: 1000, width: 3000 } } : terms }))
  const fetch = vi.fn(async (url: string) => jsonResponse(url.includes('beforeRevision=1') ? [revisions[10]] : revisions))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<OfferHistory offerId="offer" />)
  const summary = screen.getByText('Revision history')
  const details = summary.parentElement as HTMLDetailsElement
  details.open = true
  fireEvent(details, new Event('toggle'))
  await screen.findByText('Changed from previous revision: Price, Duration, Creative, Ad position, Ad size')
  expect(screen.getAllByText('Same terms as the previous revision')).toHaveLength(8)
  await user.click(screen.getByRole('button', { name: 'Show earlier revisions' }))
  await screen.findByText('Revision 1 · Streamer')
  expect(screen.getAllByText('Same terms as the previous revision')).toHaveLength(9)
  expect(fetch.mock.calls[1][0]).toContain('beforeRevision=1')
})
