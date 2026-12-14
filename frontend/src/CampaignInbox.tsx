import { useEffect, useState } from 'react'
import { postJson } from './offerApi'
import { ParticipationHistory } from './ParticipationHistory'
import { authLink } from './authNavigation'

type Request = {
  id: string; channelId: string; version: number; createdAt: string; initiatedBy: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'
}
type Entry = Request & { channelName?: string }
const labels = { PENDING: 'Pending', ACCEPTED: 'Accepted', REJECTED: 'Declined', WITHDRAWN: 'Withdrawn' }
const button = 'rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50'

export function CampaignInbox({ campaignId, published, direction, onClose }: {
  campaignId: string; published: boolean; direction: 'APPLICATION' | 'INVITATION'; onClose: () => void
}) {
  const invitations = direction === 'INVITATION'
  const heading = invitations ? 'Sent invitations' : 'Applications'
  const requestLabel = invitations ? 'invitation' : 'application'
  const [entries, setEntries] = useState<Entry[]>([])
  const [after, setAfter] = useState('')
  const [next, setNext] = useState('')
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const [filter, setFilter] = useState('')
  const [expired, setExpired] = useState(false)

  function showSignIn() {
    setExpired(true); setEntries([]); setNext(''); setActionError(''); setMessage(''); setLoadError(false)
  }

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal, cache: 'no-store' as const }
    async function load() {
      const query = new URLSearchParams({ campaignId, direction, limit: '10' })
      if (filter) query.set('status', filter)
      if (after) query.set('after', after)
      const response = await fetch('/api/participations?' + query, options)
      if (response.status === 401) { showSignIn(); return }
      if (!response.ok) throw new Error()
      const page: Request[] = await response.json()
      const named = await Promise.all(page.map(async (application): Promise<Entry> => {
        try {
          const channel = await fetch('/api/catalog/streamers/' + application.channelId, options)
          if (channel.ok) {
            const { displayName } = await channel.json() as { displayName: string }
            return { ...application, channelName: displayName }
          }
        } catch {
          // An unavailable public profile should not hide a private application.
        }
        return application
      }))
      if (controller.signal.aborted) return
      setEntries(previous => after ? [...previous, ...named] : named)
      setNext(response.headers.get('X-Next-Cursor') ?? '')
    }
    load().catch(() => { if (!controller.signal.aborted) setLoadError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [campaignId, direction, after, reload, filter])

  async function decide(entry: Entry, action: 'ACCEPT' | 'REJECT' | 'WITHDRAW') {
    if (busy || loading) return
    setBusy(entry.id)
    setActionError('')
    setMessage('')
    try {
      const saved = await postJson<Request>('/api/participations/' + entry.id + '/decision',
        { action, expectedVersion: entry.version })
      setEntries(previous => previous.map(item => item.id === saved.id ? { ...item, ...saved } : item)
        .filter(item => !filter || item.status === filter))
      setMessage(action === 'ACCEPT'
        ? 'Application accepted. Agree the ad area, price and time in an offer before any space is reserved.'
        : action === 'REJECT' ? 'Application declined.' : 'Invitation withdrawn.')
    } catch (failure) {
      if (failure instanceof Error && failure.message === '401') { showSignIn(); return }
      setActionError(failure instanceof Error && failure.message === '409'
        ? 'The request changed or is no longer eligible. Refresh to see its current status.'
        : 'Could not update the request. Try again.')
    } finally { setBusy('') }
  }

  if (expired) return <section className="space-y-2 border-t border-slate-200 pt-3">
    <h3 className="font-semibold">{heading}</h3>
    <p><a href={authLink('/login')} className="text-sky-800 underline">Log in</a> to view campaign requests.</p>
    <button type="button" className={button} onClick={onClose}>Close</button>
  </section>
  return <section className="space-y-3 border-t border-slate-200 pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{heading}</h3>
      <button type="button" className={button} disabled={!!busy} onClick={onClose}>Close</button>
    </div>
    <label className="flex items-center gap-2 text-sm font-medium">Request status
      <select value={filter} disabled={!!busy} className="rounded-lg border border-slate-300 bg-white px-3 py-2"
        onChange={event => {
          setFilter(event.target.value); setEntries([]); setAfter(''); setNext('');
          setLoading(true); setLoadError(false); setActionError(''); setMessage('')
        }}>
        <option value="">All statuses</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {message && <p role="status" className="text-sm text-sky-900">{message}</p>}
    {loading && <p role="status">Loading {requestLabel}s…</p>}
    {loadError && <p role="alert">Could not load {requestLabel}s. <button type="button" className="underline"
      onClick={() => { setLoadError(false); setLoading(true); setReload(value => value + 1) }}>Try again</button></p>}
    {!loading && !loadError && !entries.length && <p>{filter ? 'No ' + requestLabel + 's match this status.' : 'No ' + requestLabel + 's yet.'}</p>}
    <ul className="divide-y divide-slate-200">
      {entries.map(entry => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          {entry.channelName
            ? <a className="break-words font-medium text-sky-800 underline" href={'/streamers/' + entry.channelId}>{entry.channelName}</a>
            : <p className="break-words text-sm">Channel {entry.channelId}</p>}
          <p className="text-sm text-slate-600">{labels[entry.status]} · {new Date(entry.createdAt).toLocaleDateString('en')}</p>
          {entry.status === 'ACCEPTED' && <p className="mt-1 text-sm text-slate-600">Participation agreed. An accepted advertising offer is still needed to reserve space.</p>}
          <ParticipationHistory key={entry.id + ':' + entry.version} id={entry.id} direction={direction} initiatedBy={entry.initiatedBy} />
        </div>
        {published && entry.status === 'ACCEPTED' && entry.channelName && <a className={button + ' bg-sky-700 text-white'}
          href={'/streamers/' + entry.channelId + '?campaign=' + encodeURIComponent(campaignId)}>Make campaign offer</a>}
        {invitations && entry.status === 'PENDING' && <button type="button" className={button} disabled={!!busy || loading}
          onClick={() => void decide(entry, 'WITHDRAW')}>{busy === entry.id ? 'Withdrawing…' : 'Withdraw invitation'}</button>}
        {!invitations && published && entry.status === 'PENDING' && <div className="flex flex-wrap gap-2">
          <button type="button" className={button + ' bg-sky-700 text-white'} disabled={!!busy || loading}
            onClick={() => void decide(entry, 'ACCEPT')}>Accept</button>
          <button type="button" className={button} disabled={!!busy || loading}
            onClick={() => void decide(entry, 'REJECT')}>Decline</button>
        </div>}
      </li>)}
    </ul>
    {actionError && <p role="alert" className="text-sm text-red-700">{actionError}{' '}
      <button type="button" className="underline" onClick={() => {
        setActionError(''); setLoadError(false); setLoading(true); setAfter(''); setReload(value => value + 1)
      }}>Refresh {requestLabel}s</button>
    </p>}
    {next && !loading && !loadError && <button type="button" className={button} disabled={!!busy}
      onClick={() => { setLoading(true); setAfter(next) }}>Show more</button>}
  </section>
}
