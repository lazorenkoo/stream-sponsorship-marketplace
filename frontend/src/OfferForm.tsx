import { useReservations, overlaps } from './useReservations'
import { postJson } from './offerApi'
import { PlacementHours } from './PlacementHours'
import { useEffect, useState, type FormEvent } from 'react'
import { StreamAreaPicker, type Rectangle } from './StreamAreaPicker'
import type { Placement } from './StreamerDetails'
import { useBeforeStart } from './useBeforeStart'
import { OfferInterval } from './OfferInterval'

type Creative = { id: string; title: string; format: string; widthPx: number; heightPx: number }
type Draft = { id: string; version: number; status: string }
const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

const input = 'block w-full rounded-lg border border-slate-300 px-3 py-2'
const primary = 'rounded-lg bg-sky-700 px-4 py-2 font-semibold text-white disabled:opacity-50'

export function OfferForm({ channelId, campaignId, initialCategory, placement, close }: { initialCategory: string; channelId: string; campaignId: string | null; placement: Placement; close: () => void }) {
  const [creatives, setCreatives] = useState<Creative[] | null>(null)
  const [creativeId, setCreativeId] = useState('')
  const [start, setStart] = useState('')
  const [chosenInstant, setChosenInstant] = useState<string | null>(null)
  const [duration, setDuration] = useState(String(placement.durationSeconds))
  const [rectangle, setRectangle] = useState<Rectangle | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [creativeError, setCreativeError] = useState(false)
  const [creativeReload, setCreativeReload] = useState(0)

  const selectedCreative = creatives?.find(creative => creative.id === creativeId)
  const startsAt = Date.parse(chosenInstant ?? start)
  const startInstant = chosenInstant ?? (Number.isFinite(startsAt) ? new Date(startsAt).toISOString() : '')
  const seconds = Number(duration)
  const future = useBeforeStart(startInstant)
  const { reservations, error: calendarError, loading: calendarLoading, refresh: refreshReservations } =
    useReservations(channelId, startInstant, seconds)
  const occupied = reservations?.map(reservation => reservation.rectangle) ?? null
  const blocked = rectangle && occupied?.some(area => overlaps(rectangle, area))

  useEffect(() => {
    const controller = new AbortController()
    setCreativeError(false)
    async function load() {
      const available: Creative[] = []
      let after = ''
      while (true) {
        const query = new URLSearchParams({ limit: '100' })
        if (after) query.set('after', after)
        const response = await fetch('/api/creatives?' + query, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error()
        const page: Creative[] = await response.json()
        available.push(...page)
        if (page.length < 100) break
        after = page[page.length - 1].id
      }
      if (!controller.signal.aborted) setCreatives(available)
    }
    load().catch(() => { if (!controller.signal.aborted) setCreativeError(true) })
    return () => controller.abort()
  }, [creativeReload])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || sent || !rectangle?.width || !rectangle.height || !occupied || blocked) return
    if (startsAt <= Date.now()) { setError('Choose a start time in the future.'); return }
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    let saved = draft
    try {
      saved ??= await postJson<Draft>('/api/offers', { placementId: placement.id, campaignId, terms: {
        creativeId: data.get('creativeId'), price: placement.negotiable ? data.get('price') : placement.minimumPrice,
        currency: placement.currency, durationSeconds: seconds, mode: 'SCHEDULED',
        startsAt: startInstant, advertisingCategory: data.get('category'), rectangle,
      } })
      setDraft(saved)
      await postJson('/api/offers/' + saved.id + '/send', { expectedVersion: saved.version })
      setSent(true)
    } catch (failure) {
      setError(saved
        ? 'The offer was saved as a draft. Check the placement availability and retry sending.'
        : failure instanceof Error && failure.message === '409'
          ? 'This placement, campaign or creative is no longer eligible for the offer.'
          : 'Could not create the offer. Check the terms and try again.')
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-sky-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{campaignId ? 'Make a campaign offer' : 'Make an offer'} · {placement.title}</h2>
        <button type="button" disabled={busy} onClick={close} className="text-sm text-sky-800 underline">Close</button>
      </div>
      {sent ? <p role="status">Offer sent. The streamer can now review it.{' '}
        <a href={'/offers/' + draft!.id} className="text-sky-800 underline">View offer</a>
      </p> : <>
        <fieldset disabled={busy || !!draft} className="grid gap-3 sm:grid-cols-2">
          <label>Creative<select name="creativeId" required className={input} value={creativeId} onChange={event => setCreativeId(event.target.value)}>
            <option value="">{creativeError ? 'Creatives unavailable' : creatives === null ? 'Loading creatives…' : 'Choose a creative'}</option>
            {creatives?.map(creative => <option key={creative.id} value={creative.id}>{creative.title}</option>)}
          </select></label>
          <label>Advertising category
            {placement.unrestrictedCategories
              ? <input name="category" defaultValue={initialCategory} className={input} required maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="gaming" />
              : <select name="category" defaultValue={initialCategory || placement.allowedCategories[0]} className={input} required>{placement.allowedCategories.map(category => <option key={category}>{category}</option>)}</select>}
          </label>
          <label>Start time (local)<input type="datetime-local" step={1} required className={input} value={start}
            onChange={event => { setStart(event.target.value); setChosenInstant(null) }} /></label>
          <label>Duration (seconds)<input type="number" required min={1} max={604800} className={input}
            readOnly={!placement.negotiable} value={duration}
            onChange={event => { setDuration(event.target.value) }} /></label>
          <label>Price ({placement.currency})<input type="number" name="price" required min={0} max={9999999999.99}
            step="0.01" className={input} readOnly={!placement.negotiable} defaultValue={placement.minimumPrice?.toFixed(2) ?? ''} /></label>
        </fieldset>
        <OfferInterval startsAt={startInstant} seconds={seconds} />
        {creativeError && <p role="alert">Could not load your creatives. <button type="button"
          disabled={busy || !!draft} className="text-sky-800 underline"
          onClick={() => setCreativeReload(value => value + 1)}>Retry creatives</button></p>}
        {selectedCreative && <SelectedCreative key={selectedCreative.id} creative={selectedCreative} />}
        {!draft && <PlacementHours placementId={placement.id} duration={seconds} onChoose={instant => {
          if (busy || instant === startInstant) return
          const date = new Date(instant)
          setStart(new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19))
          setChosenInstant(instant)
        }} />}
        {creatives?.length === 0 && <p>Upload a creative to send with your offer. <a className="text-sky-800 underline" href="/creatives">Manage creatives</a></p>}
        <p className="text-sm">{placement.zone
          ? 'Draw your ad area inside the outlined zone.'
          : 'Draw your ad area anywhere on the layout.'} Red areas are reserved for the selected time.</p>
        <StreamAreaPicker area={rectangle} onChange={setRectangle} zone={placement.zone} occupied={occupied ?? []}
          disabled={!!draft || busy || !occupied} />
        {calendarLoading && <p role="status">Checking reservations…</p>}
        {calendarError && <p role="alert">{calendarError} <button type="button" className="underline"
          onClick={refreshReservations}>Retry</button></p>}
        {!!reservations?.length && <details className="text-sm">
          <summary className="w-fit cursor-pointer text-sky-800">Reserved intervals ({reservations.length})</summary>
          <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-slate-700">
            {reservations.map((reservation, index) => <li key={index}>
              {timeFormat.formatRange(new Date(reservation.startsAt), new Date(reservation.endsAt))}
            </li>)}
          </ul>
        </details>}
        {blocked && <p role="alert">The selected area overlaps a reservation.</p>}
        {startInstant && !future && <p role="alert">Choose a start time in the future.</p>}
        {error && <p role="alert" className="text-red-700">{error}{draft && <> <a href={'/offers/' + draft.id}
          className="underline">Open saved draft</a></>}</p>}
        <button className={primary} disabled={busy || !future || !occupied || !rectangle?.width || !rectangle.height || !!blocked || !creatives?.length}>
          {busy ? 'Sending…' : draft ? 'Retry sending' : 'Send offer'}
        </button>
      </>}
    </form>
  )
}


function SelectedCreative({ creative }: { creative: Creative }) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [retry, setRetry] = useState(0)
  const path = '/api/creatives/' + creative.id + '/content'

  return <figure className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
    <figcaption className="break-words font-medium">{creative.title} · {creative.format} · {creative.widthPx} × {creative.heightPx} px</figcaption>
    {!loaded && !failed && <p role="status">Loading creative preview…</p>}
    {failed ? <p role="alert">Could not load the preview. <button type="button" className="text-sky-800 underline"
      onClick={() => { setFailed(false); setLoaded(false); setRetry(value => value + 1) }}>Try again</button></p>
      : <img key={retry} src={path} alt={creative.title} className="max-h-64 w-full rounded-md bg-slate-100 object-contain"
          onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />}
    <a href={path} target="_blank" rel="noreferrer" className="inline-block font-medium text-sky-800 underline">Open full creative</a>
  </figure>
}
