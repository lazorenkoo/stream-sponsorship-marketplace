import { authLink } from './authNavigation'
import { postJson } from './offerApi'
import { Radio } from 'lucide-react'
import { useEffect, useState } from 'react'

export function Header() {
  const [roles, setRoles] = useState<string[]>([])
  const [signedOut, setSignedOut] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/users/me', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!controller.signal.aborted) setSignedOut(response.status === 401)
        if (response.ok) {
          const profile: { roles: string[] } = await response.json()
          if (!controller.signal.aborted) {
            setRoles(profile.roles)
            setSignedIn(true)
          }
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  async function logout() {
    if (loggingOut) return
    setLoggingOut(true)
    setLogoutError('')
    try {
      await postJson<void>('/api/auth/logout')
      window.location.assign('/')
    } catch {
      setLogoutError('Could not log out. Try again.')
      setLoggingOut(false)
    }
  }

  const advertiser = roles.includes('ADVERTISER')
  const campaigns = window.location.pathname.startsWith('/campaigns')
  const currentTab = 'rounded-full bg-sky-100 px-4 py-2 text-sm font-semibold text-sky-900'
  const otherTab = 'rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-sky-50'

  return (
    <header className="border-b border-sky-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-8">
        <a href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
          <span className="grid size-9 place-items-center rounded-xl bg-sky-100 text-sky-700">
            <Radio size={19} aria-hidden="true" />
          </span>
          StreamBid
        </a>

        <nav aria-label="Marketplace" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
          <a href="/" aria-current={window.location.pathname === '/' ? 'page' : undefined} className={campaigns ? otherTab : currentTab}>
            Streamers
          </a>
          <a href="/campaigns" aria-current={window.location.pathname === '/campaigns' ? 'page' : undefined} className={campaigns ? currentTab : otherTab}>
            Ad Campaigns
          </a>
        </nav>

        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {roles.includes('STREAMER') && <a href="/campaigns/activity"
            aria-current={window.location.pathname === '/campaigns/activity' ? 'page' : undefined}
            className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Campaign activity</a>}
          {advertiser && <a href="/campaigns/manage" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">My campaigns</a>}
          {advertiser && <a href="/creatives" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Creatives</a>}
          <a href="/bookings" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Bookings</a>
          <a href="/offers" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Offers</a>
          <a href="/profile" className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Profile</a>
          {signedIn && <button type="button" disabled={loggingOut} onClick={() => void logout()}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-sky-50 disabled:opacity-50">
            {loggingOut ? 'Logging out…' : 'Log out'}
          </button>}
          {logoutError && <p role="alert" className="text-sm font-normal text-red-700">{logoutError}</p>}
          {signedOut && <>
            <a href={authLink('/login')} className="rounded-lg px-3 py-2 text-slate-700 hover:bg-sky-50">Log in</a>
            <a href={authLink('/register')} className="rounded-lg bg-sky-700 px-3 py-2 text-white hover:bg-sky-800">Sign up</a>
          </>}
        </div>
      </div>
    </header>
  )
}
