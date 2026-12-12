import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { ProfileSettings } from './ProfileSettings'
import { jsonResponse } from './test/offerFixture'

it('keeps unsaved profile edits when channel loading fails and is retried', async () => {
  let channels = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/users/me') return jsonResponse({ roles: ['STREAMER'] })
    if (path === '/api/users/me/settings') return jsonResponse({ displayName: 'Demo streamer', channelDescription: '', coverUrl: null })
    if (path === '/api/channels') return ++channels === 1 ? jsonResponse({}, 503) : jsonResponse([])
    return jsonResponse({}, 404)
  }))
  const user = userEvent.setup()
  render(<ProfileSettings />)
  const name = await screen.findByLabelText('Display name')
  await user.clear(name)
  await user.type(name, 'Unsaved name')
  await user.click(await screen.findByRole('button', { name: 'Retry channels' }))
  await screen.findByText('No channels connected yet.')
  expect((name as HTMLInputElement).value).toBe('Unsaved name')
  expect(channels).toBe(2)
})

it('retries failed profile loading without leaving the settings page', async () => {
  let profiles = 0
  vi.stubGlobal('fetch', vi.fn(async (path: string) => {
    if (path === '/api/users/me') return ++profiles === 1 ? jsonResponse({}, 503) : jsonResponse({ roles: ['ADVERTISER'] })
    if (path === '/api/users/me/settings') return jsonResponse({ displayName: 'Advertiser', channelDescription: null, coverUrl: null })
    return jsonResponse({}, 404)
  }))
  const user = userEvent.setup()
  render(<ProfileSettings />)
  await user.click(await screen.findByRole('button', { name: 'Retry profile' }))
  expect((await screen.findByLabelText('Display name') as HTMLInputElement).value).toBe('Advertiser')
  expect(screen.queryByRole('button', { name: 'Connect Twitch' })).toBeNull()
})
