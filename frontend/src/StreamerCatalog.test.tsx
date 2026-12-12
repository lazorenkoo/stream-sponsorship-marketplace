import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { StreamerCatalog } from './StreamerCatalog'
import { StreamerDetails } from './StreamerDetails'
import { jsonResponse } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('restores a shared platform filter and preserves it in channel links', async () => {
  window.history.replaceState(null, '', '/?platform=TWITCH')
  const fetch = vi.fn().mockResolvedValue(jsonResponse({ streamers: [{ channelId: 'channel', displayName: 'Demo streamer', platform: 'TWITCH' }], audience: {}, nextCursor: null }))
  vi.stubGlobal('fetch', fetch)
  render(<StreamerCatalog />)
  const link = await screen.findByRole('link', { name: /Demo streamer/ })
  expect(link.getAttribute('href')).toBe('/streamers/channel?platform=TWITCH')
  expect(fetch.mock.calls[0][0]).toContain('platform=TWITCH')
})

it('updates the address when changing or clearing the platform', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ streamers: [], audience: {}, nextCursor: null })))
  const user = userEvent.setup()
  render(<StreamerCatalog />)
  await user.selectOptions(screen.getByLabelText('Platform'), 'KICK')
  await waitFor(() => expect(window.location.search).toBe('?platform=KICK'))
  await user.selectOptions(screen.getByLabelText('Platform'), '')
  expect(window.location.search).toBe('')
})

it('returns from a channel to its filtered catalog without accepting arbitrary destinations', () => {
  window.history.replaceState(null, '', '/streamers/channel?platform=TWITCH')
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 404)))
  render(<StreamerDetails id="channel" />)
  expect(screen.getByRole('link', { name: /All streamers/ }).getAttribute('href')).toBe('/?platform=TWITCH')
})
