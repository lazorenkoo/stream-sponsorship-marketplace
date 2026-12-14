import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BookingInterval } from './BookingInterval'

it('retains exact instants and duration across a daylight-saving transition', () => {
  const start = '2027-10-31T00:59:30Z', end = '2027-10-31T01:00:30Z'
  const { container } = render(<BookingInterval startsAt={start} endsAt={end} />)
  expect([...container.querySelectorAll('time')].map(time => time.dateTime)).toEqual([start, end])
  expect(screen.getByText('60 seconds')).toBeTruthy()
  expect(screen.getByText('Your time zone: ' + Intl.DateTimeFormat().resolvedOptions().timeZone)).toBeTruthy()
})

it('shows both dates for a reservation crossing midnight', () => {
  const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'long' })
  const start = '2027-01-15T12:00:00Z', end = '2027-01-17T12:00:00Z'
  render(<BookingInterval startsAt={start} endsAt={end} />)
  expect(screen.getByText(format.format(new Date(start)))).toBeTruthy()
  expect(screen.getByText(format.format(new Date(end)))).toBeTruthy()
  expect(screen.getByText('172,800 seconds')).toBeTruthy()
})
