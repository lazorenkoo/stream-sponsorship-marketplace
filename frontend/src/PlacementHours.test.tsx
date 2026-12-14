import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { PlacementHours } from './PlacementHours'
import { jsonResponse } from './test/offerFixture'

it('refreshes changed hours and prevents selecting stale windows during a failed page load', async () => {
  const windows = Array.from({ length: 11 }, (_, index) => ({
    startsAt: new Date(Date.UTC(2027, 0, 15, index)).toISOString(),
    endsAt: new Date(Date.UTC(2027, 0, 15, index, 30)).toISOString(),
  }))
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse(windows))
    .mockResolvedValueOnce(jsonResponse({}, 503)).mockResolvedValueOnce(jsonResponse([]))
  vi.stubGlobal('fetch', fetch)
  const choose = vi.fn()
  const user = userEvent.setup()
  render(<PlacementHours placementId="placement" duration={60} onChoose={choose} />)
  await screen.findByRole('button', { name: 'Show more hours' })
  await user.click(screen.getByRole('button', { name: 'Show more hours' }))
  await screen.findByRole('alert')
  const stale = screen.getAllByRole('button', { name: 'Use this window' })[0]
  expect((stale as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(stale)
  expect(choose).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Refresh hours' }))
  await waitFor(() => expect(screen.getByText('No upcoming placement hours.')).toBeTruthy())
  expect(screen.queryByRole('button', { name: 'Use this window' })).toBeNull()
  expect(fetch.mock.calls[2][0]).not.toContain('after=')
})
