import { authLink } from './authNavigation'
import { OfferActivity } from './OfferActivity'
import { useEffect, useState } from 'react'
import { postJson } from './offerApi'
import { CounterOfferForm } from './CounterOfferForm'
import { OfferHistory } from './OfferHistory'
import { OfferAcceptance } from './OfferAcceptance'
import { CreativePreview } from './CreativePreview'
import { OfferInterval } from './OfferInterval'

export type Offer = {
  bookingId: string | null
  campaignId: string | null
  id: string
  placementId: string
  channelId: string
  channelName: string
  placementTitle: string
  version: number
  revision: number
  status: string
  recipient: boolean
  advertiser: boolean
  terms: {
    creativeId: string
    mode: 'SCHEDULED' | 'FLEXIBLE'
    price: number
    currency: string
    startsAt: string | null
    durationSeconds: number
    advertisingCategory: string
    rectangle: { x: number; y: number; width: number; height: number }
  }
}

type Action = 'accept' | 'decline' | 'send' | 'withdraw'

const confirmations: Record<Action, string> = {
  accept: 'Offer accepted. Reservation created.',
  decline: 'Offer declined.',
  send: 'Offer sent to the streamer.',
  withdraw: 'Offer withdrawn.',
}
const statusLabel: Record<string, string> = {
  DRAFT: 'Draft', PENDING: 'Awaiting a response', COUNTERED: 'Counteroffer', ACCEPTED: 'Accepted',
  REJECTED: 'Declined', WITHDRAWN: 'Withdrawn',
}
const pageSize = 20
const actionClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50'

export function OffersPage({ id }: { id?: string }) {
  const campaignId = new URLSearchParams(window.location.search).get('campaign')
  const [filter, setFilter] = useState(() => {
    const value = new URLSearchParams(window.location.search).get('status') ?? ''
    return Object.hasOwn(statusLabel, value) ? value : ''
  })
  const [offers, setOffers] = useState<Offer[]>([])
  const [cursor, setCursor] = useState('')
  const [next, setNext] = useState('')
  const [status, setStatus] = useState('loading')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [bookingId, setBookingId] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [withdrawing, setWithdrawing] = useState('')
  const [declining, setDeclining] = useState('')
  const [countering, setCountering] = useState('')
  const [accepting, setAccepting] = useState('')
  const [staleOffers, setStaleOffers] = useState<string[]>([])
  const inboxQuery = new URLSearchParams()
  if (campaignId) inboxQuery.set('campaign', campaignId)
  if (filter) inboxQuery.set('status', filter)
  const context = inboxQuery.size ? '?' + inboxQuery : ''

  function showSignIn() {
    setOffers([])
    setNext('')
    setAccepting('')
    setCountering('')
    setWithdrawing('')
    setError('')
    setMessage('')
    setBookingId('')
    setStatus('guest')
    setDeclining('')
  }

  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams({ limit: String(pageSize + 1) })
    if (filter) query.set('status', filter)
    if (campaignId) query.set('campaignId', campaignId)
    if (cursor) query.set('after', cursor)
    fetch(id ? '/api/offers/' + id : '/api/offers?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (controller.signal.aborted) return
        if (response.status === 401) { showSignIn(); return }
        if (response.status === 404 && id) { setOffers([]); setStatus('missing'); return }
        if (!response.ok) throw new Error()
        const page: Offer[] = id ? [await response.json()] : await response.json()
        if (controller.signal.aborted) return
        setOffers(previous => [...(cursor ? previous : []), ...page.slice(0, pageSize)])
        setNext(page.length > pageSize ? page[pageSize - 1].id : '')
        setStatus('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [cursor, retry, campaignId, filter, id])

  function reload() {
    setDeclining('')
    setStaleOffers([])
    setStatus('loading')
    setCursor('')
    setNext('')
    setOffers([])
    setCountering('')
    setAccepting('')
    setWithdrawing('')
    setRetry(value => value + 1)
  }

  function saveOffer(saved: Offer) {
    setOffers(previous => previous.map(item => item.id === saved.id ? saved : item))
    if (!id && filter && saved.status !== filter) reload()
  }

  async function respond(offer: Offer, action: Action) {
    if (busy || staleOffers.includes(offer.id)) return
    setBusy(offer.id)
    setError('')
    setMessage('')
    setBookingId('')
    try {
      const path = '/api/offers/' + offer.id
      const expectedVersion = offer.version
      let result: Offer
      if (action === 'accept') {
        const booking = await postJson<{ id: string }>(path + '/accept', { expectedVersion })
        setBookingId(booking.id)
        result = { ...offer, bookingId: booking.id, status: 'ACCEPTED', version: expectedVersion + 1 }
      } else if (action === 'send') {
        result = await postJson<Offer>(path + '/send', { expectedVersion })
      } else {
        result = await postJson<Offer>(path + '/close', { expectedVersion, action: action === 'decline' ? 'REJECT' : 'WITHDRAW' })
      }
      saveOffer(result)
      setWithdrawing('')
      setAccepting('')
      setMessage(confirmations[action])
    } catch (failure) {
      if (failure instanceof Error && failure.message === '401') { showSignIn(); return }
      const conflict = failure instanceof Error && failure.message === '409'
      if (conflict) {
        setStaleOffers(previous => [...new Set([...previous, offer.id])])
        setCountering('')
        setWithdrawing('')
      }
      if (action === 'accept' && conflict) setAccepting('')
      setError(conflict
        ? 'This offer changed or the placement is unavailable. Refresh before trying again.'
        : 'Could not respond to this offer. Try again.')
    } finally { setBusy('') }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-8 text-slate-900">
      {id && <a href={'/offers' + context} className="text-sm font-medium text-sky-800 underline">← All offers</a>}
      <h1 className="text-2xl font-semibold">{id ? 'Offer details' : campaignId ? 'Campaign offers' : 'Offers'}</h1>
      {!id && status !== 'guest' && <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">Status
          <select value={filter} disabled={!!busy} className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            onChange={event => {
              setFilter(event.target.value)
              const url = new URL(window.location.href)
              if (event.target.value) url.searchParams.set('status', event.target.value)
              else url.searchParams.delete('status')
              window.history.replaceState(window.history.state, '', url)
              setError(''); setMessage(''); setBookingId(''); reload()
            }}>
            <option value="">All offers</option>
            {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button type="button" className={actionClass} disabled={!!busy || status === 'loading'} onClick={() => {
          setError(''); setMessage(''); setBookingId(''); reload()
        }}>Refresh</button>
      </div>}
      {campaignId && <div className="flex flex-wrap gap-3 text-sm font-medium text-sky-800">
        <a href="/campaigns/manage" className="underline">My campaigns</a>
        <a href="/offers" className="underline">All offers</a>
      </div>}
      {status === 'loading' && <p role="status">Loading offers…</p>}
      {status === 'missing' && <p>This offer is unavailable.</p>}
      {id && status === 'ready' && <button type="button" className={actionClass} disabled={!!busy} onClick={reload}>Refresh offer</button>}
      {status === 'guest' && <p><a className="text-sky-800 underline" href={authLink('/login')}>Log in</a> to view your offers.</p>}
      {status === 'error' && <p role="alert">Could not load offers. <button type="button" className="underline"
        onClick={() => { setStatus('loading'); setRetry(value => value + 1) }}>Try again</button></p>}
      {status === 'ready' && offers.length === 0 && <p>{filter ? 'No offers match this status.' : 'No offers yet.'}</p>}
      {message && <p role="status">{message}{bookingId && <> <a className="text-sky-800 underline"
        href={'/bookings/' + bookingId}>View booking</a></>}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <ul className="space-y-3">
        {offers.map(offer => {
          const { terms } = offer
          const preview = '/api/offers/' + offer.id + '/revisions/' + offer.revision + '/creative'
          const open = offer.status === 'PENDING' || offer.status === 'COUNTERED'
          const canRespond = offer.recipient && open
          const canSend = offer.advertiser && offer.status === 'DRAFT'
          const canWithdraw = offer.advertiser && (open || canSend)
          return (
            <li key={offer.id} className="grid gap-4 rounded-xl border border-sky-100 bg-white p-4 sm:grid-cols-[1fr_12rem]">
              <div className="space-y-2">
                <h2 className="break-words font-semibold">{offer.placementTitle}</h2>
                {!id && <a href={'/offers/' + offer.id + context} className="inline-block text-sm font-medium text-sky-800 underline">View offer</a>}
                <a className="inline-block break-words text-sm font-medium text-sky-800 underline"
                  href={'/streamers/' + offer.channelId}>{offer.channelName}</a>
                {offer.campaignId && <a href={'/campaigns/' + offer.campaignId} className="text-sm font-medium text-sky-800 underline">
                  View linked campaign
                </a>}
                <p className="font-medium">{terms.price.toFixed(2)} {terms.currency} · {terms.advertisingCategory}</p>
                {terms.startsAt ? <OfferInterval startsAt={terms.startsAt} seconds={terms.durationSeconds} />
                  : <p className="text-sm text-slate-700">Flexible start · {terms.durationSeconds} s</p>}
                <p className="text-sm text-slate-600">{offer.advertiser ? 'Your offer' : 'For your channel'} · {statusLabel[offer.status] ?? offer.status}</p>
                <p className="text-sm font-medium text-sky-800">Revision {offer.revision + 1} · {canRespond
                  ? 'Your response is needed'
                  : open ? 'Waiting for the other party' : canSend ? 'Draft — not sent or reserved' : 'Negotiation closed'}</p>
                {offer.bookingId && <a className={actionClass + ' inline-block text-sky-800'} href={'/bookings/' + offer.bookingId}>
                  View booking
                </a>}
                {staleOffers.includes(offer.id) && <p role="alert" className="text-sm text-red-700">Refresh this offer before responding again. <button type="button"
                  disabled={!!busy} className="underline" onClick={reload}>Reload current terms</button></p>}
                <fieldset disabled={staleOffers.includes(offer.id)} className="space-y-2">
                {canRespond && countering !== offer.id && <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!!busy || !terms.startsAt || accepting === offer.id + ':' + offer.version}
                    onClick={() => { setDeclining(''); setError(''); setAccepting(offer.id + ':' + offer.version) }}
                    className={actionClass + ' bg-sky-700 text-white'}>Review and reserve</button>
                  <button type="button" disabled={!!busy} onClick={() => {
                    setAccepting(''); setDeclining(offer.id)
                  }} className={actionClass}>Decline</button>
                  <button type="button" className={actionClass} disabled={!!busy}
                    onClick={() => { setDeclining(''); setAccepting(''); setCountering(offer.id) }}>Suggest changes</button>
                </div>}
                {canRespond && declining === offer.id && <div className="space-y-2 rounded-lg border border-red-200 p-3">
                  <p className="text-sm">Decline this offer? This closes the negotiation without reserving any space.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={!!busy} className={actionClass + ' text-red-700'}
                      onClick={() => { setDeclining(''); void respond(offer, 'decline') }}>Confirm decline</button>
                    <button type="button" disabled={!!busy} className={actionClass}
                      onClick={() => setDeclining('')}>Keep reviewing</button>
                  </div>
                </div>}
                {canRespond && !terms.startsAt && <p className="text-sm text-slate-600">Suggest a specific start time before reserving this offer.</p>}
                {canRespond && accepting === offer.id + ':' + offer.version && <OfferAcceptance
                  key={accepting} offer={offer} busy={!!busy} close={() => setAccepting('')}
                  confirm={() => void respond(offer, 'accept')} />}
                {canRespond && countering === offer.id && <CounterOfferForm key={offer.id + ':' + offer.version} offer={offer}
                  onExpired={showSignIn} onConflict={() => {
                    setStaleOffers(previous => [...new Set([...previous, offer.id])])
                    setCountering('')
                    setError('This offer changed or the placement is unavailable. Reload the current terms.')
                  }}
                  close={() => setCountering('')} onBusy={pending => setBusy(pending ? offer.id : '')}
                  onSaved={saved => {
                    saveOffer(saved)
                    setCountering('')
                    setMessage('Changes sent. The other party can now review the revised offer.')
                  }} />}
                {(canSend || canWithdraw) && <div className="flex flex-wrap gap-2">
                  {canSend && <button type="button" disabled={!!busy} className={actionClass + ' bg-sky-700 text-white'}
                    onClick={() => void respond(offer, 'send')}>Send draft</button>}
                  {canWithdraw && (withdrawing === offer.id
                    ? <>
                      <button type="button" disabled={!!busy} className={actionClass + ' text-red-700'}
                        onClick={() => void respond(offer, 'withdraw')}>Confirm withdrawal</button>
                      <button type="button" disabled={!!busy} className={actionClass}
                        onClick={() => setWithdrawing('')}>Keep offer</button>
                    </>
                    : <button type="button" disabled={!!busy} className={actionClass}
                      onClick={() => setWithdrawing(offer.id)}>Withdraw offer</button>)}
                </div>}
                </fieldset>
                <OfferHistory key={offer.id + ':' + offer.revision} offerId={offer.id} />
                <OfferActivity key={offer.id + ':' + offer.version} offerId={offer.id} />
              </div>
              <div className="space-y-3">
                <CreativePreview src={preview} />
                <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" role="img" aria-label="Proposed ad area"
                  className="aspect-video w-full rounded-lg bg-slate-100">
                  <rect {...terms.rectangle} fill="#7dd3fc" stroke="#0369a1" strokeWidth="45" />
                </svg>
              </div>
            </li>
          )
        })}
      </ul>
      {next && status === 'ready' && <button type="button" className={actionClass}
        onClick={() => { setStatus('loading'); setCursor(next) }}>Show more</button>}
    </main>
  )
}
