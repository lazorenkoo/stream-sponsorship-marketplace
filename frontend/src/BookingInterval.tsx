export function BookingInterval({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'long', timeZone: zone })
  const duration = (Date.parse(endsAt) - Date.parse(startsAt)) / 1000
  return <div className="space-y-1 text-sm text-slate-700">
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      <dt>Starts</dt><dd><time dateTime={startsAt}>{format.format(new Date(startsAt))}</time></dd>
      <dt>Ends</dt><dd><time dateTime={endsAt}>{format.format(new Date(endsAt))}</time></dd>
      <dt>Duration</dt><dd>{new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format(duration)} seconds</dd>
    </dl>
    <p className="text-xs text-slate-500">Your time zone: {zone}</p>
  </div>
}
