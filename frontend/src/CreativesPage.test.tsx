import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CreativesPage } from './CreativesPage'
import { jsonResponse } from './test/offerFixture'

it('retries a failed private preview without reuploading the creative', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ roles: ['ADVERTISER'] }))
    .mockResolvedValueOnce(jsonResponse([{ id: 'banner', title: 'Animated banner', format: 'GIF', widthPx: 320, heightPx: 180 }]))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CreativesPage />)
  const original = await screen.findByRole('img', { name: 'Animated banner' })
  fireEvent.error(original)
  await user.click(screen.getByRole('button', { name: 'Retry preview' }))
  const retried = screen.getByRole('img', { name: 'Animated banner' })
  expect(retried).not.toBe(original)
  expect(retried.getAttribute('src')).toBe('/api/creatives/banner/content')
  expect(screen.getByRole('link', { name: 'Open full creative' }).getAttribute('href')).toBe('/api/creatives/banner/content')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('shows selected file details and rejects oversize files before any upload request', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(jsonResponse({ roles: ['ADVERTISER'] }))
    .mockResolvedValueOnce(jsonResponse([]))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CreativesPage />)
  const input = await screen.findByLabelText('Image')
  await user.upload(input, new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }))
  expect(screen.getByRole('alert').textContent).toContain('no larger than 10 MB')
  expect((screen.getByRole('button', { name: 'Upload creative' }) as HTMLButtonElement).disabled).toBe(true)
  await user.upload(input, new File(['small'], 'replacement.gif', { type: 'image/gif' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText(/replacement.gif/)).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Upload creative' }) as HTMLButtonElement).disabled).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('retries account verification after a network failure without reloading the page', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new TypeError('Network unavailable'))
    .mockResolvedValueOnce(jsonResponse({ roles: ['ADVERTISER'] })).mockResolvedValueOnce(jsonResponse([]))
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<CreativesPage />)
  await user.click(await screen.findByRole('button', { name: 'Retry account check' }))
  await screen.findByRole('button', { name: 'Upload creative' })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/users/me', '/api/users/me', '/api/creatives?limit=21'])
})

it('keeps upload controls hidden when the retried account is a streamer', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({}, 503))
    .mockResolvedValueOnce(jsonResponse({ roles: ['STREAMER'] })))
  const user = userEvent.setup()
  render(<CreativesPage />)
  await user.click(await screen.findByRole('button', { name: 'Retry account check' }))
  await screen.findByText('Creatives are available to advertisers.')
  expect(screen.queryByRole('button', { name: 'Upload creative' })).toBeNull()
})

it('clears private previews and the upload form when pagination requires sign-in', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ roles: ['ADVERTISER'] }))
    .mockResolvedValueOnce(jsonResponse(Array.from({ length: 21 }, (_, index) => ({
      id: 'banner-' + index, title: 'Private banner', format: 'PNG', widthPx: 320, heightPx: 180,
    })))).mockResolvedValueOnce(jsonResponse({}, 401)))
  const user = userEvent.setup()
  render(<CreativesPage />)
  await user.click(await screen.findByRole('button', { name: 'Show more' }))
  await screen.findByRole('link', { name: 'Log in' })
  expect(screen.queryAllByRole('img')).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Upload creative' })).toBeNull()
})
