import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { StreamerDetails } from './StreamerDetails'
import { jsonResponse } from './test/offerFixture'

it('recovers channel details after a temporary failure without navigating away', async () => {
  let channels = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/users/me') return jsonResponse({}, 401)
    if (path === '/api/catalog/streamers/channel') return ++channels === 1 ? jsonResponse({}, 503)
      : jsonResponse({ channelId: 'channel', displayName: 'Demo streamer', platform: 'TWITCH', channelDescription: null })
    return jsonResponse([])
  }))
  const user = userEvent.setup()
  render(<StreamerDetails id="channel" />)
  await user.click(await screen.findByRole('button', { name: 'Retry channel' }))
  await screen.findByRole('heading', { name: 'Demo streamer' })
  await screen.findByText('No ad placements are available right now.')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(channels).toBe(2)
})
