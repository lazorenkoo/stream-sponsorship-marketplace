import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ParticipationHistory } from './ParticipationHistory'
import { jsonResponse } from './test/offerFixture'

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
