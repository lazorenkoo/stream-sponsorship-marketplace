import { act, fireEvent, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useBeforeStart } from './useBeforeStart'

it('refreshes after focus and removes timers when the deadline changes or the view closes', () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date('2027-01-01T00:00:00Z'))
  const { result, rerender, unmount } = renderHook(({ start }) => useBeforeStart(start),
    { initialProps: { start: '2027-06-01T00:00:00Z' } })
  expect(result.current).toBe(true)
  expect(vi.getTimerCount()).toBe(1)
  vi.setSystemTime(new Date('2027-07-01T00:00:00Z'))
  act(() => fireEvent.focus(window))
  expect(result.current).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  rerender({ start: '2027-08-01T00:00:00Z' })
  expect(result.current).toBe(true)
  rerender({ start: '' })
  expect(result.current).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  rerender({ start: '2027-08-01T00:00:00Z' })
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
