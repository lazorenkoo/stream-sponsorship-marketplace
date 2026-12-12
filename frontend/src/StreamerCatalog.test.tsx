import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { StreamerCatalog } from './StreamerCatalog'
import { StreamerDetails } from './StreamerDetails'
import { jsonResponse } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('retries the failed page while retaining the platform filter and already loaded streamers', async () => {
  window.history.replaceState(null, '', '/?platform=TWITCH')
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ streamers: [{ channelId: 'first', displayName: 'First streamer', platform: 'TWITCH' }], audience: {}, nextCursor: 'cursor-one' }))
    .mockResolvedValueOnce(jsonResponse({}, 503))
    .mockResolvedValueOnce(jsonResponse({ streamers: [{ channelId: 'second', displayName: 'Second streamer', platform: 'TWITCH' }], audience: {}, nextCursor: null }))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<StreamerCatalog />)
  await user.click(await screen.findByRole('button', { name: 'Show more' }))
  await user.click(await screen.findByRole('button', { name: 'Retry catalog' }))
  await screen.findByRole('heading', { name: 'Second streamer' })
  expect(screen.getByRole('heading', { name: 'First streamer' })).toBeTruthy()
  expect(fetch.mock.calls[2][0]).toBe(fetch.mock.calls[1][0])
  expect(fetch.mock.calls[2][0]).toContain('platform=TWITCH')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('does not silently filter campaigns by a streamer catalog query', async () => {
  window.history.replaceState(null, '', '/campaigns?platform=TWITCH')
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ campaigns: [], nextBefore: null, nextBeforeId: null }))
  vi.stubGlobal('fetch', fetch)
  render(<StreamerCatalog campaigns />)
  await screen.findByText('No published campaigns yet.')
  expect(fetch.mock.calls[0][0]).not.toContain('platform=')
})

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
