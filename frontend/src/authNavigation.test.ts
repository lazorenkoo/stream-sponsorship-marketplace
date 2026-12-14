import { afterEach, expect, it } from 'vitest'
import { authLink, safeReturnTo } from './authNavigation'

const offerPath = '/offers/12345678-1234-1234-1234-123456789abc?status=PENDING&campaign=one'
afterEach(() => window.history.replaceState(null, '', '/'))

it('preserves a private offer destination through login and registration links', () => {
  window.history.replaceState(null, '', offerPath)
  const login = authLink('/login')
  expect(new URL(login, window.location.origin).searchParams.get('returnTo')).toBe(offerPath)
  window.history.replaceState(null, '', login)
  const registration = authLink('/register')
  expect(new URL(registration, window.location.origin).searchParams.get('returnTo')).toBe(offerPath)
})

it.each(['https://outside.example/offers', '//outside.example/offers', '/\\outside.example/offers', 'javascript:alert(1)', '/unknown'])
  ('rejects an unsafe or unsupported return destination: %s', value => {
    expect(safeReturnTo(value, window.location.origin)).toBe('/')
  })
