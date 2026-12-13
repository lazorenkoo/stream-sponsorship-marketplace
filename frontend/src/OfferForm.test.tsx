import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { OfferForm } from './OfferForm'
import { jsonResponse } from './test/offerFixture'
import type { Placement } from './StreamerDetails'

const placement: Placement = { id: 'placement', channelId: 'channel', title: 'Banner', position: 'Custom',
  widthPx: 320, heightPx: 180, durationSeconds: 60, minimumPrice: 10, currency: 'USD',
  negotiable: false, zone: null, unrestrictedCategories: true, allowedCategories: [] }

describe('offer creation', () => {
  it('retries unavailable creatives without losing entered terms', async () => {
    let attempts = 0
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.startsWith('/api/creatives?')) return ++attempts === 1
        ? jsonResponse({}, 503)
        : jsonResponse([{ id: 'creative', title: 'Recovered banner', format: 'PNG', widthPx: 320, heightPx: 180 }])
      if (url.includes('/hours?')) return jsonResponse([])
      if (url.includes('/reservations?')) return jsonResponse({ reservations: [], nextCursor: null })
      throw new Error('Unexpected request: ' + url)
    }))
    const user = userEvent.setup()
    render(<OfferForm channelId="channel" campaignId={null} initialCategory="gaming" placement={placement} close={vi.fn()} />)
    await screen.findByRole('button', { name: 'Retry creatives' })
    fireEvent.change(screen.getByLabelText('Start time (local)'), { target: { value: '2027-01-15T14:00' } })
    await user.clear(screen.getByLabelText('Advertising category'))
    await user.type(screen.getByLabelText('Advertising category'), 'technology')
    await user.click(screen.getByRole('button', { name: 'Retry creatives' }))
    await screen.findByRole('option', { name: 'Recovered banner' })
    expect(screen.getByLabelText('Advertising category')).toHaveProperty('value', 'technology')
    expect(screen.getByLabelText('Start time (local)')).toHaveProperty('value', '2027-01-15T14:00')
    expect(screen.queryByRole('button', { name: 'Retry creatives' })).toBeNull()
    expect(attempts).toBe(2)
  })
  it('previews the selected creative and retries sending the saved draft without creating another', async () => {
    let sendCount = 0
    const fetch = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.startsWith('/api/creatives?')) return jsonResponse([{ id: 'creative', title: 'Animated banner', format: 'GIF', widthPx: 320, heightPx: 180 }])
      if (input.includes('/hours?')) return jsonResponse([])
      if (input.includes('/reservations?')) return jsonResponse({ reservations: [], nextCursor: null })
      if (input === '/api/auth/csrf') return jsonResponse({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
      if (input === '/api/offers' && init?.method === 'POST') return jsonResponse({ id: 'saved-draft', version: 0, status: 'DRAFT' }, 201)
      if (input === '/api/offers/saved-draft/send') return jsonResponse({}, ++sendCount === 1 ? 409 : 200)
      throw new Error('Unexpected request: ' + input)
    })
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<OfferForm channelId="channel" campaignId={null} initialCategory="gaming" placement={placement} close={vi.fn()} />)
    await screen.findByRole('option', { name: 'Animated banner' })
    await user.selectOptions(screen.getByLabelText('Creative'), 'creative')
    const image = screen.getByRole('img', { name: 'Animated banner' })
    expect(image.getAttribute('src')).toBe('/api/creatives/creative/content')
    fireEvent.error(image)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    fireEvent.load(screen.getByRole('img', { name: 'Animated banner' }))
    fireEvent.change(screen.getByLabelText('Start time (local)'), { target: { value: '2027-01-15T14:00' } })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Add area' }) as HTMLButtonElement).disabled).toBe(false))
    await user.click(screen.getByRole('button', { name: 'Add area' }))
    await user.click(screen.getByRole('button', { name: 'Send offer' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('saved as a draft'))
    expect(screen.getByRole('link', { name: 'Open saved draft' }).getAttribute('href')).toBe('/offers/saved-draft')
    expect(screen.getByLabelText('Creative').matches(':disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Retry sending' }))
    expect(await screen.findByRole('status')).toHaveProperty('textContent', expect.stringContaining('Offer sent'))
    expect(screen.getByRole('link', { name: 'View offer' }).getAttribute('href')).toBe('/offers/saved-draft')
    expect(fetch.mock.calls.filter(([url]) => url === '/api/offers')).toHaveLength(1)
    expect(sendCount).toBe(2)
    const saved = fetch.mock.calls.find(([url]) => url === '/api/offers')!
    expect(JSON.parse(saved[1]!.body as string).terms).toMatchObject({ creativeId: 'creative', advertisingCategory: 'gaming', price: 10,
      rectangle: { x: 0, y: 0, width: 2500, height: 2500 } })
  })
})
