import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useReservations } from './useReservations'
import { jsonResponse } from './test/offerFixture'

describe('reservation availability', () => {
  it('discards the previous interval immediately and ignores its late response', async () => {
    let finishOld!: (response: Response) => void
    const fetch = vi.fn().mockImplementationOnce(() => new Promise<Response>(resolve => { finishOld = resolve }))
      .mockResolvedValueOnce(jsonResponse({ reservations: [], nextCursor: null }))
    vi.stubGlobal('fetch', fetch)
    const { result, rerender } = renderHook(({ start }) => useReservations('channel', start, 60),
      { initialProps: { start: '2027-01-15T12:00:00.123456Z' } })
    rerender({ start: '2027-01-15T14:00:00.654321Z' })
    await waitFor(() => expect(result.current.reservations).toEqual([]))
    const signal = fetch.mock.calls[0][1].signal as AbortSignal
    expect(signal.aborted).toBe(true)
    await act(async () => finishOld(jsonResponse({ reservations: [{ rectangle: { x: 0, y: 0, width: 1, height: 1 } }], nextCursor: null })))
    expect(result.current.reservations).toEqual([])
    const query = new URL(fetch.mock.calls[1][0], 'http://localhost').searchParams
    expect(query.get('to')).toBe('2027-01-15T14:01:00.654321Z')
  })

  it('requires a new successful check after refresh and rejects invalid intervals', async () => {
    let refreshed!: (response: Response) => void
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ reservations: [], nextCursor: null }))
      .mockImplementationOnce(() => new Promise<Response>(resolve => { refreshed = resolve })))
    const { result, rerender } = renderHook(({ duration }) => useReservations('channel', '2027-01-15T14:00:00Z', duration),
      { initialProps: { duration: 60 } })
    await waitFor(() => expect(result.current.reservations).toEqual([]))
    act(() => result.current.refresh())
    expect(result.current.reservations).toBeNull()
    await act(async () => refreshed(jsonResponse({}, 503)))
    expect(result.current.error).toBe('Could not check reservations.')
    rerender({ duration: 0 })
    expect(result.current.reservations).toBeNull()
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBe('')
  })
})
