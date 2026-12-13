import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { CreativePreview } from './CreativePreview'

it('retries the same revision and resets a failed preview when the revision changes', async () => {
  const user = userEvent.setup()
  const { rerender } = render(<CreativePreview src="/api/offers/one/revisions/0/creative" />)
  fireEvent.error(screen.getByRole('img'))
  await user.click(screen.getByRole('button', { name: 'Retry creative' }))
  expect(screen.getByRole('img').getAttribute('src')).toBe('/api/offers/one/revisions/0/creative')
  fireEvent.error(screen.getByRole('img'))
  rerender(<CreativePreview src="/api/offers/one/revisions/1/creative" />)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('img').getAttribute('src')).toBe('/api/offers/one/revisions/1/creative')
  expect(screen.getByRole('link', { name: 'Open creative' }).getAttribute('href')).toBe('/api/offers/one/revisions/1/creative')
})
