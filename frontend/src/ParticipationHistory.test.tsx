import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ParticipationHistory } from './ParticipationHistory'
import { jsonResponse } from './test/offerFixture'
import userEvent from '@testing-library/user-event'

it.each(['APPLICATION', 'INVITATION'] as const)('loads private %s history on demand and shows roles without account IDs', async direction => {
  const fetch = vi.fn(async (_url: string) => jsonResponse([
    { version: 1, status: 'ACCEPTED', actorId: 'recipient-private-id', occurredAt: '2026-12-01T11:00:00Z' },
    { version: 0, status: 'PENDING', actorId: 'initiator-private-id', occurredAt: '2026-12-01T10:00:00Z' },
  ]))
  vi.stubGlobal('fetch', fetch)
  render(<ParticipationHistory id="request" initiatedBy="initiator-private-id" direction={direction} />)
  expect(fetch).not.toHaveBeenCalled()
  const details = screen.getByText('Request history').parentElement as HTMLDetailsElement
  details.open = true
  fireEvent(details, new Event('toggle'))
  await screen.findByText('Sent · ' + (direction === 'APPLICATION' ? 'Streamer' : 'Advertiser'))
  expect(screen.getByText('Accepted · ' + (direction === 'APPLICATION' ? 'Advertiser' : 'Streamer'))).toBeTruthy()
  expect(screen.queryByText(/private-id/)).toBeNull()
  expect(fetch.mock.calls[0][0]).toBe('/api/participations/request/events?limit=11')
})

it('clears loaded private history when an earlier page requires a new session', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('beforeVersion=1') ? jsonResponse({}, 401)
    : jsonResponse(Array.from({ length: 11 }, (_, i) => ({ version: 10 - i, status: 'ACCEPTED',
      actorId: 'recipient', occurredAt: '2026-12-01T11:00:00Z' })))))
  const user = userEvent.setup()
  render(<ParticipationHistory id="request" initiatedBy="initiator" direction="APPLICATION" />)
  const details = screen.getByText('Request history').parentElement as HTMLDetailsElement
  details.open = true
  fireEvent(details, new Event('toggle'))
  await user.click(await screen.findByRole('button', { name: 'Earlier request activity' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryByText('Accepted · Advertiser')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Earlier request activity' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Retry history' })).toBeNull()
})

it('retains the first history page while retrying the failed earlier page with the same cursor', async () => {
  let older = 0
  const fetch = vi.fn(async (url: string) => {
    if (url.includes('beforeVersion=1')) return ++older === 1 ? jsonResponse({}, 503)
      : jsonResponse([{ version: 0, status: 'PENDING', actorId: 'initiator', occurredAt: '2026-12-01T10:00:00Z' }])
    return jsonResponse(Array.from({ length: 11 }, (_, i) => ({ version: 10 - i, status: 'ACCEPTED',
      actorId: 'recipient', occurredAt: '2026-12-01T11:00:00Z' })))
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<ParticipationHistory id="request" initiatedBy="initiator" direction="APPLICATION" />)
  const details = screen.getByText('Request history').parentElement as HTMLDetailsElement
  details.open = true
  fireEvent(details, new Event('toggle'))
  await user.click(await screen.findByRole('button', { name: 'Earlier request activity' }))
  await screen.findByRole('button', { name: 'Retry history' })
  expect(screen.getAllByText('Accepted · Advertiser')).toHaveLength(10)
  await user.click(screen.getByRole('button', { name: 'Retry history' }))
  await screen.findByText('Sent · Streamer')
  expect(screen.getAllByText('Accepted · Advertiser')).toHaveLength(10)
  expect(screen.queryByRole('button', { name: 'Earlier request activity' })).toBeNull()
  expect(fetch.mock.calls.slice(-2).every(([url]) => url.includes('beforeVersion=1'))).toBe(true)
})
