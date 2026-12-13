import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { OffersPage } from './OffersPage'
import { jsonResponse, offerFixture } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('blocks repeat responses after a version conflict until current terms are reloaded', async () => {
  let reads = 0
  let writes = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    if (init?.method === 'POST') { writes++; return jsonResponse({}, 409) }
    return jsonResponse({ ...offerFixture, version: ++reads === 1 ? 3 : 4, revision: reads === 1 ? 2 : 3 })
  }))
  const user = userEvent.setup()
  render(<OffersPage id="offer-one" />)
  await user.click(await screen.findByRole('button', { name: 'Decline' }))
  await user.click(screen.getByRole('button', { name: 'Confirm decline' }))
  await screen.findByRole('button', { name: 'Reload current terms' })
  expect(screen.getByRole('button', { name: 'Decline' }).matches(':disabled')).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Decline' }))
  expect(writes).toBe(1)
  await user.click(screen.getByRole('button', { name: 'Reload current terms' }))
  await screen.findByText('Revision 4 · Your response is needed')
  expect(screen.getByRole('button', { name: 'Decline' }).matches(':disabled')).toBe(false)
})

it('keeps inbox status and campaign context on direct offer links', async () => {
  window.history.replaceState(null, '', '/offers?campaign=one&status=PENDING')
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([offerFixture])))
  render(<OffersPage />)
  expect((await screen.findByRole('link', { name: 'View offer' })).getAttribute('href'))
    .toBe('/offers/offer-one?campaign=one&status=PENDING')
})

it('keeps the filtered inbox destination when an offer link requires sign-in', async () => {
  window.history.replaceState(null, '', '/offers/12345678-1234-1234-1234-123456789abc?status=PENDING&campaign=one')
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 401)))
  render(<OffersPage id="12345678-1234-1234-1234-123456789abc" />)
  const login = await screen.findByRole('link', { name: 'Log in' })
  expect(new URL(login.getAttribute('href')!, window.location.origin).searchParams.get('returnTo')).toBe(window.location.pathname + window.location.search)
  expect(screen.getByRole('link', { name: '← All offers' }).getAttribute('href')).toBe('/offers?campaign=one&status=PENDING')
})

it('loads a private offer directly without paging through the inbox', async () => {
  const fetch = vi.fn(async (_path: string) => jsonResponse(offerFixture))
  vi.stubGlobal('fetch', fetch)
  render(<OffersPage id="offer-one" />)
  await screen.findByRole('heading', { name: 'Lower banner' })
  expect(fetch.mock.calls[0][0]).toBe('/api/offers/offer-one')
  expect(screen.getByRole('button', { name: 'Refresh offer' })).toBeTruthy()
  expect(screen.queryByLabelText('Status')).toBeNull()
})

it('does not expose offer content when the direct link is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 404)))
  render(<OffersPage id="private-offer" />)
  await screen.findByText('This offer is unavailable.')
  expect(screen.queryByRole('button', { name: 'Review and reserve' })).toBeNull()
})

it('distinguishes a reply needed from waiting on the other party without exposing recipient actions', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse([
    offerFixture,
    { ...offerFixture, id: 'waiting-offer', recipient: false, advertiser: true, revision: 4 },
  ])))
  render(<OffersPage />)
  await screen.findByText('Revision 3 · Your response is needed')
  expect(screen.getByText('Revision 5 · Waiting for the other party')).toBeTruthy()
  expect(screen.getAllByRole('button', { name: 'Review and reserve' })).toHaveLength(1)
})

it('labels unsent drafts as unreserved and does not offer recipient acceptance', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse([
    { ...offerFixture, status: 'DRAFT', advertiser: true, recipient: false, revision: 0 },
  ])))
  render(<OffersPage />)
  await screen.findByText('Revision 1 · Draft — not sent or reserved')
  expect(screen.getByRole('button', { name: 'Send draft' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Review and reserve' })).toBeNull()
})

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
  await user.click(screen.getByRole('button', { name: 'Confirm decline' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByRole('heading', { name: 'Lower banner' })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('does not close a negotiation until decline is confirmed and lets the recipient keep reviewing', async () => {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => init?.method === 'POST'
    ? jsonResponse({ ...offerFixture, status: 'REJECTED', version: 4 })
    : _url === '/api/auth/csrf' ? jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    : jsonResponse(offerFixture))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<OffersPage id="offer-one" />)
  await user.click(await screen.findByRole('button', { name: 'Decline' }))
  expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Keep reviewing' }))
  expect(screen.queryByRole('button', { name: 'Confirm decline' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Decline' }))
  await user.click(screen.getByRole('button', { name: 'Confirm decline' }))
  await screen.findByText('Offer declined.')
  const writes = fetch.mock.calls.filter(([, init]) => init?.method === 'POST')
  expect(writes).toHaveLength(1)
  expect(JSON.parse(writes[0][1]!.body as string)).toEqual({ expectedVersion: offerFixture.version, action: 'REJECT' })
})
