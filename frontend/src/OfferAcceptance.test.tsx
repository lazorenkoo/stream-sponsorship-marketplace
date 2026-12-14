import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OfferAcceptance } from './OfferAcceptance'
import { jsonResponse, offerFixture } from './test/offerFixture'

describe('reservation review', () => {
  it('disables reservation when its start passes while the review remains open', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date('2027-01-15T11:59:59Z'))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ reservations: [], nextCursor: null })))
    render(<OfferAcceptance offer={offerFixture} busy={false} confirm={vi.fn()} close={vi.fn()} />)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect((screen.getByRole('button', { name: 'Confirm reservation' }) as HTMLButtonElement).disabled).toBe(false)
    await act(async () => vi.advanceTimersByTimeAsync(2000))
    expect((screen.getByRole('button', { name: 'Confirm reservation' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('alert').textContent).toContain('start time has passed')
  })

  it('waits for all calendar pages and blocks a conflict found on a later page', async () => {
    let finish!: (value: Response) => void
    const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ reservations: [], nextCursor: 'page-two' }))
      .mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve }))
    vi.stubGlobal('fetch', fetch)
    const confirm = vi.fn()
    render(<OfferAcceptance offer={offerFixture} busy={false} confirm={confirm} close={vi.fn()} />)
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect((screen.getByRole('button', { name: 'Confirm reservation' }) as HTMLButtonElement).disabled).toBe(true)
    finish(jsonResponse({ reservations: [{ startsAt: offerFixture.terms.startsAt,
      endsAt: '2027-01-15T12:01:00Z', rectangle: offerFixture.terms.rectangle }], nextCursor: null }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('no longer available'))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm reservation' }))
    expect(confirm).not.toHaveBeenCalled()
    expect(fetch.mock.calls[1][0]).toContain('cursor=page-two')
  })

  it('retries failed availability and confirms only the reviewed revision', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ reservations: [], nextCursor: null })))
    const confirm = vi.fn()
    const close = vi.fn()
    const user = userEvent.setup()
    render(<OfferAcceptance offer={offerFixture} busy={false} confirm={confirm} close={close} />)
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirm reservation' }) as HTMLButtonElement).disabled).toBe(false))
    expect(screen.getByRole('link', { name: /this revision/ }).getAttribute('href')).toBe('/api/offers/offer-one/revisions/2/creative')
    expect(screen.getByText('125.50 USD')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Confirm reservation' }))
    expect(confirm).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Back to offer' }))
    expect(close).toHaveBeenCalledOnce()
  })
})
