import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { StreamerCatalog } from './StreamerCatalog'
import { StreamerDetails } from './StreamerDetails'
import { CampaignDetails } from './CampaignDetails'
import { jsonResponse } from './test/offerFixture'

afterEach(() => window.history.replaceState(null, '', '/'))

it('restores platform controls and resets pagination when browser history changes', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ streamers: [], audience: {}, nextCursor: null })))
  const user = userEvent.setup()
  render(<StreamerCatalog />)
  await user.selectOptions(screen.getByLabelText('Platform'), 'TWITCH')
  await screen.findByText('No listed streamers on Twitch.')
  await user.selectOptions(screen.getByLabelText('Platform'), 'KICK')
  await screen.findByText('No listed streamers on Kick.')
  act(() => {
    window.history.replaceState(null, '', '/?platform=TWITCH')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await screen.findByText('No listed streamers on Twitch.')
  expect((screen.getByLabelText('Platform') as HTMLSelectElement).value).toBe('TWITCH')
})

it('treats unknown platform values in history as an unfiltered catalog', async () => {
  const fetch = vi.fn(async () => jsonResponse({ streamers: [], audience: {}, nextCursor: null }))
  vi.stubGlobal('fetch', fetch)
  render(<StreamerCatalog />)
  await screen.findByText('No listed streamers yet.')
  act(() => {
    window.history.replaceState(null, '', '/?platform=UNKNOWN')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await waitFor(() => expect(fetch.mock.calls.length).toBe(2))
  expect((screen.getByLabelText('Platform') as HTMLSelectElement).value).toBe('')
})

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

it('shows campaign platform filters and sends their shared value to the catalog', async () => {
  window.history.replaceState(null, '', '/campaigns?platform=TWITCH')
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ campaigns: [], nextBefore: null, nextBeforeId: null }))
  vi.stubGlobal('fetch', fetch)
  render(<StreamerCatalog campaigns />)
  await screen.findByText('No published campaigns yet.')
  expect(fetch.mock.calls[0][0]).toContain('platform=TWITCH')
  expect((screen.getByLabelText('Platform') as HTMLSelectElement).value).toBe('TWITCH')
})

it('preserves the campaign platform in detail links and filters the next platform choice', async () => {
  window.history.replaceState(null, '', '/campaigns?platform=TWITCH')
  const fetch = vi.fn(async () => jsonResponse({ campaigns: [{ id: 'campaign', title: 'Sponsor campaign', description: 'Demo', platforms: ['TWITCH', 'KICK'] }], nextBefore: null, nextBeforeId: null }))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<StreamerCatalog campaigns />)
  expect((await screen.findByRole('link', { name: 'View campaign' })).getAttribute('href')).toBe('/campaigns/campaign?platform=TWITCH')
  await user.selectOptions(screen.getByLabelText('Platform'), 'KICK')
  await waitFor(() => expect(fetch.mock.calls.length).toBe(2))
  expect(window.location.search).toBe('?platform=KICK')
})

it('returns from a published campaign to the filtered campaign catalog', () => {
  window.history.replaceState(null, '', '/campaigns/campaign?platform=KICK')
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 404)))
  render(<CampaignDetails id="campaign" />)
  expect(screen.getByRole('link', { name: /All ad campaigns/ }).getAttribute('href')).toBe('/campaigns?platform=KICK')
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
