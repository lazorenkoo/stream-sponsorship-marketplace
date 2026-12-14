import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CampaignDetails } from './CampaignDetails'
import { jsonResponse } from './test/offerFixture'

it('shows invitation acceptance and its updated private history on the campaign page', async () => {
  const request = { id: 'request', channelId: 'channel', direction: 'INVITATION', initiatedBy: 'advertiser', status: 'PENDING', version: 0 }
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    if (path === '/api/catalog/campaigns/campaign') return jsonResponse({ id: 'campaign', title: 'Launch', description: '', platforms: ['TWITCH'] })
    if (path === '/api/users/me') return jsonResponse({ roles: ['STREAMER'] })
    if (path === '/api/channels') return jsonResponse([{ id: 'channel', displayName: 'My channel', platform: 'TWITCH', authorizationRequired: false }])
    if (path.startsWith('/api/participations?')) return jsonResponse([request])
    if (path === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
    if (init?.method === 'POST') return jsonResponse({ ...request, status: 'ACCEPTED', version: 1 })
    if (path.includes('/events?')) return jsonResponse([{ version: 1, status: 'ACCEPTED', actorId: 'streamer', occurredAt: '2026-12-01T10:00:00Z' }])
    throw new Error('Unexpected request: ' + path)
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CampaignDetails id="campaign" />)
  await user.click(await screen.findByRole('button', { name: 'Accept invitation' }))
  await screen.findByText('Participation agreed — no advertising space reserved yet.')
  expect(screen.queryByRole('button', { name: 'Accept invitation' })).toBeNull()
  const details = screen.getByText('Request history').parentElement as HTMLDetailsElement
  details.open = true
  fireEvent(details, new Event('toggle'))
  await screen.findByText('Accepted · Streamer')
  const write = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(JSON.parse(write[1]!.body as string)).toEqual({ action: 'ACCEPT', expectedVersion: 0 })
})
