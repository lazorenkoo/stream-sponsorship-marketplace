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

it('removes placement actions and the selected offer form when a later page requires sign-in', async () => {
  let pages = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/users/me') return jsonResponse({ roles: ['ADVERTISER'] })
    if (path === '/api/catalog/streamers/channel') return jsonResponse({ channelId: 'channel', displayName: 'Demo streamer', platform: 'TWITCH', channelDescription: null })
    if (path.startsWith('/api/catalog/placements?')) return ++pages === 1
      ? jsonResponse(Array.from({ length: 21 }, (_, index) => ({ id: 'placement-' + index, channelId: 'channel', title: 'Banner',
        position: 'Custom', widthPx: 320, heightPx: 180, durationSeconds: 60, minimumPrice: 10, currency: 'USD',
        negotiable: false, zone: null, unrestrictedCategories: true, allowedCategories: [] }))) : jsonResponse({}, 401)
    return jsonResponse([])
  }))
  const user = userEvent.setup()
  render(<StreamerDetails id="channel" />)
  await user.click((await screen.findAllByRole('button', { name: 'Make an offer' }))[0])
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Show more' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryAllByRole('button', { name: 'Make an offer' })).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})
