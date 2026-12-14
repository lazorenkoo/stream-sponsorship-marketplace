import { useReservations, overlaps } from './useReservations'
import type { Offer } from './OffersPage'
import { useBeforeStart } from './useBeforeStart'
import { CreativePreview } from './CreativePreview'

const dateTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'long' })
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50'

export function OfferAcceptance({ offer, busy, confirm, close }: {
  offer: Offer; busy: boolean; confirm: () => void; close: () => void
}) {
  const { terms } = offer
  const future = useBeforeStart(terms.startsAt)
  const { reservations, loading, error, refresh } = useReservations(
    offer.channelId, terms.startsAt ?? '', terms.durationSeconds)
  const conflict = reservations?.some(item => overlaps(item.rectangle, terms.rectangle))
  const start = terms.startsAt ? new Date(terms.startsAt) : null
  const end = start ? new Date(start.getTime() + terms.durationSeconds * 1000) : null
  const preview = '/api/offers/' + offer.id + '/revisions/' + offer.revision + '/creative'

  return <section aria-label="Review reservation" className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/50 p-3 text-sm">
    <h3 className="font-semibold">Review reservation · revision {offer.revision + 1}</h3>
    <dl className="space-y-2">
      <div><dt className="text-slate-600">Agreed price</dt><dd className="font-semibold">{terms.price.toFixed(2)} {terms.currency}</dd></div>
      {start && end && <div><dt className="text-slate-600">Reserved interval (your local time)</dt>
        <dd><time dateTime={terms.startsAt!}>{dateTime.format(start)}</time><br />to <time dateTime={end.toISOString()}>{dateTime.format(end)}</time></dd>
      </div>}
      <div><dt className="text-slate-600">Duration</dt><dd>{terms.durationSeconds} seconds</dd></div>
      <div><dt className="text-slate-600">Category</dt><dd className="break-words">{terms.advertisingCategory}</dd></div>
    </dl>
    <a href={preview} target="_blank" rel="noreferrer" className="inline-block font-medium text-sky-800 underline">Open this revision’s creative</a>
    <CreativePreview src={preview} label="Creative being accepted" />
    <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" role="img" aria-label="Selected area and existing reservations"
      className="aspect-video w-full rounded-lg bg-white">
      {reservations?.map((item, index) => <rect key={index} {...item.rectangle} fill="#fecaca" stroke="#b91c1c" strokeWidth="35" />)}
      <rect {...terms.rectangle} fill="#7dd3fc" fillOpacity=".65" stroke="#0369a1" strokeWidth="45" />
    </svg>
    <p className="text-xs text-slate-600">Blue is this offer’s area. Red areas are already reserved during this interval.</p>
    {loading && <p role="status">Checking current reservations…</p>}
    {error && <p role="alert">{error} <button type="button" disabled={busy} className="underline" onClick={refresh}>Retry</button></p>}
    {conflict && <p role="alert" className="text-red-700">This area is no longer available. Suggest a different area or time.</p>}
    {!future && <p role="alert" className="text-red-700">The start time has passed or is not specified. Suggest a future time before reserving.</p>}
    <p>Confirming accepts this revision and creates a reservation. Final availability and placement capacity are checked when you confirm.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy || !future || reservations === null || !!conflict} onClick={confirm}
        className={button + ' bg-sky-700 text-white'}>{busy ? 'Reserving…' : 'Confirm reservation'}</button>
      <button type="button" disabled={busy} onClick={close} className={button}>Back to offer</button>
    </div>
  </section>
}
