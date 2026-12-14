import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CampaignInbox } from './CampaignInbox'
import { jsonResponse } from './test/offerFixture'

it('filters campaign requests on the server and resets a previous pagination cursor', async () => {
  const fetch = vi.fn(async (path: string) => {
    if (path.startsWith('/api/catalog/streamers/')) return jsonResponse({ displayName: 'Demo channel' })
    const query = new URL(path, window.location.origin).searchParams
    if (query.get('status') === 'REJECTED') return jsonResponse([])
    const response = jsonResponse([{ id: query.has('after') ? 'second' : 'first', channelId: 'channel',
      status: 'PENDING', version: 0, createdAt: '2026-12-01T10:00:00Z' }])
    if (!query.has('after')) response.headers.set('X-Next-Cursor', 'cursor-one')
    return response
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CampaignInbox campaignId="campaign" published direction="APPLICATION" onClose={vi.fn()} />)
  await user.click(await screen.findByRole('button', { name: 'Show more' }))
  await screen.findAllByRole('link', { name: 'Demo channel' })
  await user.selectOptions(screen.getByLabelText('Request status'), 'REJECTED')
  await screen.findByText('No applications match this status.')
  const last = fetch.mock.calls.filter(([url]) => url.startsWith('/api/participations?')).at(-1)![0]
  const query = new URL(last, window.location.origin).searchParams
  expect(query.get('status')).toBe('REJECTED')
  expect(query.get('campaignId')).toBe('campaign')
  expect(query.get('direction')).toBe('APPLICATION')
  expect(query.has('after')).toBe(false)
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})

it.each(['pagination', 'decision'])('clears private requests when the session expires during %s', async mode => {
  let pages = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    if (init?.method === 'POST') return jsonResponse({}, 401)
    if (path.startsWith('/api/catalog/streamers/')) return jsonResponse({ displayName: 'Private channel' })
    if (++pages > 1) return jsonResponse({}, 401)
    const response = jsonResponse([{ id: 'request', channelId: 'channel', initiatedBy: 'streamer',
      status: 'PENDING', version: 0, createdAt: '2026-12-01T10:00:00Z' }])
    response.headers.set('X-Next-Cursor', 'next')
    return response
  }))
  const user = userEvent.setup()
  render(<CampaignInbox campaignId="campaign" published direction="APPLICATION" onClose={vi.fn()} />)
  await screen.findByRole('link', { name: 'Private channel' })
  await user.click(screen.getByRole('button', { name: mode === 'pagination' ? 'Show more' : 'Accept' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByRole('link', { name: 'Private channel' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  expect(screen.queryByText('Request history')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})

it('confirms acceptance without claiming a reservation and removes it from the pending filter', async () => {
  const request = { id: 'request', channelId: 'channel', initiatedBy: 'streamer', status: 'PENDING', version: 2,
    createdAt: '2026-12-01T10:00:00Z' }
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    if (init?.method === 'POST') return jsonResponse({ ...request, status: 'ACCEPTED', version: 3 })
    if (path.startsWith('/api/catalog/streamers/')) return jsonResponse({ displayName: 'Demo channel' })
    return jsonResponse([request])
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CampaignInbox campaignId="campaign" published direction="APPLICATION" onClose={vi.fn()} />)
  await screen.findByRole('button', { name: 'Accept' })
  await user.selectOptions(screen.getByLabelText('Request status'), 'PENDING')
  await user.click(await screen.findByRole('button', { name: 'Accept' }))
  await screen.findByText('Application accepted. Agree the ad area, price and time in an offer before any space is reserved.')
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  expect(screen.getByText('No applications match this status.')).toBeTruthy()
  const write = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(JSON.parse(write[1]!.body as string)).toEqual({ action: 'ACCEPT', expectedVersion: 2 })
})
