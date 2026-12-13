import { BookingInterval } from './BookingInterval'

export function OfferInterval({ startsAt, seconds }: { startsAt: string | null; seconds: number }) {
  const start = Date.parse(startsAt ?? '')
  if (!Number.isFinite(start) || !Number.isInteger(seconds) || seconds < 1 || seconds > 604800) return null
  const end = new Date(start + seconds * 1000).toISOString()
    .replace(/\.\d+Z$/, startsAt!.match(/\.\d+Z$/)?.[0] ?? '.000Z')
  return <section aria-label="Proposed interval" className="rounded-lg border border-slate-200 p-3">
    <BookingInterval startsAt={startsAt!} endsAt={end} />
    <p className="mt-2 text-xs text-slate-500">Proposed time — space is reserved only after acceptance.</p>
  </section>
}
