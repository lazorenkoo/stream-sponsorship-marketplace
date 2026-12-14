export function safeReturnTo(value: string | null, origin: string): string {
  if (!value?.startsWith('/') || value.startsWith('//')) return '/'
  try {
    const target = new URL(value, origin)
    if (target.origin !== origin) return '/'
    const page = /^\/(?:|offers(?:\/[0-9a-f-]{36})?|bookings(?:\/[0-9a-f-]{36})?|creatives|profile|streamers\/[0-9a-f-]{36}|campaigns(?:\/(?:manage|activity|[0-9a-f-]{36}))?)$/i
    if (!page.test(target.pathname)) return '/'
    return target.pathname + target.search + target.hash
  } catch {
    return '/'
  }
}

export function authLink(page: '/login' | '/register', destination?: string): string {
  const current = window.location
  const fromAuth = current.pathname === '/login' || current.pathname === '/register'
  const returnTo = safeReturnTo(destination ?? (fromAuth
    ? new URLSearchParams(current.search).get('returnTo')
    : current.pathname + current.search + current.hash), current.origin)
  return page + '?' + new URLSearchParams({ returnTo })
}
