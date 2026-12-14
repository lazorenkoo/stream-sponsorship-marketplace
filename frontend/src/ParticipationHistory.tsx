import { useEffect, useState } from 'react'
import { authLink } from './authNavigation'

type Entry = { version: number; status: string; actorId: string; occurredAt: string }
const labels: Record<string, string> = { PENDING: 'Sent', ACCEPTED: 'Accepted', REJECTED: 'Declined', WITHDRAWN: 'Withdrawn' }

export function ParticipationHistory({ id, direction, initiatedBy }: {
  id: string; direction: 'APPLICATION' | 'INVITATION'; initiatedBy: string
}) {
  const [open, setOpen] = useState(false)
  return <details onToggle={event => setOpen(event.currentTarget.open)} className="text-sm">
    <summary className="w-fit cursor-pointer font-medium text-sky-800">Request history</summary>
    {open && <Events id={id} direction={direction} initiatedBy={initiatedBy} />}
  </details>
}

function Events({ id, direction, initiatedBy }: { id: string; direction: string; initiatedBy: string }) {
  const [events, setEvents] = useState<Entry[]>([])
  const [before, setBefore] = useState<number | null>(null)
  const [next, setNext] = useState<number | null>(null)
  const [status, setStatus] = useState('loading')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams({ limit: '11' })
    if (before !== null) query.set('beforeVersion', String(before))
    fetch('/api/participations/' + id + '/events?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (controller.signal.aborted) return
        if (response.status === 401) { setEvents([]); setNext(null); setStatus('guest'); return }
        if (!response.ok) throw new Error()
        const page: Entry[] = await response.json()
        if (controller.signal.aborted) return
        setEvents(previous => [...(before === null ? [] : previous), ...page.slice(0, 10)])
        setNext(page.length > 10 ? page[9].version : null)
        setStatus('ready')
      }).catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [id, before, retry])
  if (status === 'guest') return <p className="mt-2"><a href={authLink('/login')}
    className="text-sky-800 underline">Log in</a> to view request history.</p>
  return <div className="mt-2 space-y-2">
    <ol className="divide-y divide-slate-200 rounded-lg bg-slate-50">
      {events.map(event => <li key={event.version} className="p-2">
        <p>{labels[event.status] ?? event.status} · {(event.actorId === initiatedBy) === (direction === 'APPLICATION') ? 'Streamer' : 'Advertiser'}</p>
        <time dateTime={event.occurredAt} className="text-slate-600">{new Date(event.occurredAt).toLocaleString('en')}</time>
      </li>)}
    </ol>
    {status === 'loading' && <p role="status">Loading request history…</p>}
    {status === 'error' && <p role="alert">Could not load request history. <button type="button" className="underline"
      onClick={() => { setStatus('loading'); setRetry(value => value + 1) }}>Retry history</button></p>}
    {status === 'ready' && !events.length && <p>No recorded request activity.</p>}
    {status === 'ready' && next !== null && <button type="button" className="text-sky-800 underline"
      onClick={() => { setStatus('loading'); setBefore(next) }}>Earlier request activity</button>}
  </div>
}
