import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BookingAgreement } from './BookingAgreement'
import { jsonResponse } from './test/offerFixture'

describe('agreed booking terms', () => {
  it('shows the accepted revision geometry and its private creative, rather than latest terms', async () => {
    const fetch = vi.fn(async (_url: string) => jsonResponse([{
      revision: 2, proposedByRole: 'STREAMER', createdAt: '2027-01-01T10:00:00Z',
      terms: { price: 25, currency: 'USD', durationSeconds: 60, advertisingCategory: 'gaming',
        startsAt: '2027-01-15T14:00:00Z', rectangle: { x: 1250, y: 2000, width: 3000, height: 1500 } },
    }]))
    vi.stubGlobal('fetch', fetch)
    render(<BookingAgreement offerId="agreed-offer" revision={2} />)
    const area = await screen.findByRole('img', { name: 'Agreed ad area' })
    expect(area.querySelector('rect')?.getAttribute('x')).toBe('1250')
    expect(area.querySelector('rect')?.getAttribute('width')).toBe('3000')
    expect(screen.getByText('Left 12.5% · Top 20%')).toBeTruthy()
    expect(screen.getByText('Width 30% · Height 15%')).toBeTruthy()
    expect(screen.getByText('Revision 3')).toBeTruthy()
    expect(fetch.mock.calls[0][0]).toBe('/api/offers/agreed-offer/revisions?beforeRevision=3&limit=1')
    expect(screen.getByRole('link', { name: 'Open agreed creative' }).getAttribute('href'))
      .toBe('/api/offers/agreed-offer/revisions/2/creative')
    fireEvent.error(screen.getByRole('img', { name: 'Agreed ad creative' }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('img', { name: 'Agreed ad creative' }).getAttribute('src'))
      .toBe('/api/offers/agreed-offer/revisions/2/creative')
  })
})
