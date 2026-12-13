import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { OfferInterval } from './OfferInterval'

it('shows the full proposed interval across midnight without losing fractional precision', () => {
  const { container } = render(<OfferInterval startsAt="2027-01-15T23:59:30.123456Z" seconds={90} />)
  const times = container.querySelectorAll('time')
  expect(times[0].dateTime).toBe('2027-01-15T23:59:30.123456Z')
  expect(times[1].dateTime).toBe('2027-01-16T00:01:00.123456Z')
  expect(screen.getByText('90 seconds')).toBeTruthy()
  expect(screen.getByText(/^Your time zone:/)).toBeTruthy()
  expect(screen.getByText('Proposed time — space is reserved only after acceptance.')).toBeTruthy()
})

it('waits for a valid start and whole-second duration instead of displaying an invalid interval', () => {
  const { rerender } = render(<OfferInterval startsAt={null} seconds={60} />)
  expect(screen.queryByRole('region')).toBeNull()
  rerender(<OfferInterval startsAt="2027-01-15T10:00:00Z" seconds={0} />)
  expect(screen.queryByRole('region')).toBeNull()
})
