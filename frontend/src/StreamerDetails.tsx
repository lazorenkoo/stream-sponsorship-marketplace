import { authLink } from './authNavigation'
import { useEffect, useState } from 'react'
import { OfferForm } from './OfferForm'
import type { Rectangle } from './StreamAreaPicker'
import { StreamerPhoto, type Streamer } from './StreamerCatalog'

export type Placement = {
  channelId: string
  id: string
  title: string
  position: string
  widthPx: number
  heightPx: number
  durationSeconds: number
  minimumPrice: number | null
  currency: string
  negotiable: boolean
  zone: Rectangle | null
  unrestrictedCategories: boolean
  allowedCategories: string[]
}

const pageSize = 20

export function StreamerDetails({ id }: { id: string }) {
  const campaignId = new URLSearchParams(window.location.search).get('campaign')
  const returnPlatform = new URLSearchParams(window.location.search).get('platform')
  const catalogHref = returnPlatform && ['TWITCH', 'YOUTUBE', 'KICK'].includes(returnPlatform)
    ? '/?' + new URLSearchParams({ platform: returnPlatform }) : '/'
  const [channel, setChannel] = useState<Streamer | null>(null)
  const [category, setCategory] = useState('')
  const [categoryInput, setCategoryInput] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [placements, setPlacements] = useState<Placement[]>([])
  const [after, setAfter] = useState('')
  const [next, setNext] = useState('')
  const [profileStatus, setProfileStatus] = useState('loading')
  const [profileRevision, setProfileRevision] = useState(0)
  const [placementStatus, setPlacementStatus] = useState('loading')
  const [retry, setRetry] = useState(0)
  const [canOffer, setCanOffer] = useState(false)
  const [selectedPlacement, setSelectedPlacement] = useState<Placement | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/users/me', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) return
        const profile: { roles: string[] } = await response.json()
        if (!controller.signal.aborted) setCanOffer(profile.roles.includes('ADVERTISER'))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/catalog/streamers/' + id, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (controller.signal.aborted) return
        if (response.status === 404) { setProfileStatus('missing'); return }
        if (!response.ok) throw new Error()
        const profile: Streamer = await response.json()
        if (!controller.signal.aborted) {
          setChannel(profile)
          setProfileStatus('ready')
        }
      })
      .catch(() => { if (!controller.signal.aborted) setProfileStatus('error') })
    return () => controller.abort()
  }, [id, profileRevision])

  useEffect(() => {
    if (!channel) return
    const controller = new AbortController()
    const query = new URLSearchParams({ channelId: id, limit: String(pageSize + 1) })
    if (category) query.set('category', category)
    if (after) query.set('after', after)
    fetch('/api/catalog/placements?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (controller.signal.aborted) return
        if (response.status === 401) {
          setPlacements([])
          setNext('')
          setSelectedPlacement(null)
          setCanOffer(false)
          setPlacementStatus('guest')
          return
        }
        if (!response.ok) throw new Error()
        const page: Placement[] = await response.json()
        if (controller.signal.aborted) return
        setPlacements(previous => [...(after ? previous : []), ...page.slice(0, pageSize)])
        setNext(page.length > pageSize ? page[pageSize - 1].id : '')
        setPlacementStatus('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setPlacementStatus('error') })
    return () => controller.abort()
  }, [after, channel, id, retry, category])

  function filterCategory(value: string) {
    setCategory(value)
    setAfter('')
    setNext('')
    setPlacements([])
    setPlacementStatus('loading')
    setRetry(value => value + 1)
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 text-slate-900">
      <a className="text-sm font-medium text-sky-800 hover:underline" href={catalogHref}>← All streamers</a>
      {profileStatus === 'loading' && <p role="status">Loading channel…</p>}
      {profileStatus === 'missing' && <p>This channel is no longer listed.</p>}
      {profileStatus === 'error' && <p role="alert">Could not load this channel. <button type="button" className="font-medium text-sky-800 underline"
        onClick={() => { setProfileStatus('loading'); setProfileRevision(value => value + 1) }}>Retry channel</button></p>}
      {channel && <>
        <header className="flex flex-wrap items-start gap-5 rounded-xl border border-sky-100 bg-white p-4 sm:p-5">
          <div className="w-28 shrink-0"><StreamerPhoto channel={channel} /></div>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-semibold">{channel.displayName}</h1>
            <p className="text-sm text-slate-600">{channel.platform}</p>
            {channel.channelDescription && <p className="mt-3 whitespace-pre-line break-words">{channel.channelDescription}</p>}
          </div>
        </header>
        {campaignId && <a className="text-sm font-medium text-sky-800 underline" href={'/campaigns/' + encodeURIComponent(campaignId)}>
          View linked campaign
        </a>}
        <section aria-labelledby="placements-heading" className="space-y-3">
          <h2 id="placements-heading" className="text-xl font-semibold">Available ad placements</h2>
          {placementStatus !== 'guest' && <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={event => {
            event.preventDefault()
            filterCategory(categoryInput.trim())
          }}>
            <label className="block font-medium">Advertising category
              <input className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={categoryInput} onChange={event => setCategoryInput(event.target.value)}
                maxLength={40} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="e.g. gaming" />
            </label>
            <button className="rounded-lg bg-sky-700 px-3 py-2 font-semibold text-white">Apply</button>
            {(category || categoryInput) && <button type="button" className="rounded-lg border border-slate-300 px-3 py-2"
              onClick={() => { setCategoryInput(''); filterCategory('') }}>Clear</button>}
          </form>}
          {placementStatus === 'loading' && <p role="status">Loading placements…</p>}
          {placementStatus === 'guest' && <p><a className="text-sky-800 underline" href={authLink('/login')}>Log in</a> to see available placements.</p>}
          {placementStatus === 'error' && <p role="alert">Could not load placements. <button type="button" className="text-sky-800 underline"
            onClick={() => { setPlacementStatus('loading'); setRetry(value => value + 1) }}>Try again</button></p>}
          {placementStatus === 'ready' && placements.length === 0 && <p>{category ? 'No available placements accept this category.' : 'No ad placements are available right now.'}</p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {placements.map(placement => <li key={placement.id} className="min-w-0 space-y-1 rounded-xl border border-sky-100 bg-white p-4">
              <h3 className="break-words font-semibold">{placement.title}</h3>
              <p className="break-words text-sm text-slate-600">{placement.position} · {placement.widthPx} × {placement.heightPx} px · {placement.durationSeconds} s</p>
              <p className="text-sm font-medium">{placement.minimumPrice === null ? 'Negotiable price' : (placement.negotiable ? 'From ' : '') + placement.minimumPrice.toFixed(2) + ' ' + placement.currency}</p>
              <p className="break-words text-sm text-slate-600">{placement.unrestrictedCategories ? 'All advertising categories' : placement.allowedCategories.join(', ')}</p>
              {placement.zone ? <details className="py-2 text-sm">
                <summary className="w-fit cursor-pointer font-medium text-sky-800">View allowed ad area</summary>
                <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" role="img" aria-label="Allowed placement area"
                  className="my-2 aspect-video w-full max-w-64 rounded border border-slate-300 bg-slate-100">
                  <rect {...placement.zone} fill="#e0f2fe" stroke="#0369a1" strokeWidth="55" />
                </svg>
                <p>Left {placement.zone.x / 100}% · Top {placement.zone.y / 100}%</p>
                <p>Width {placement.zone.width / 100}% · Height {placement.zone.height / 100}%</p>
                <p className="mt-1 text-slate-600">Draw your proposed area inside this zone. The streamer reviews your offer before it is reserved.</p>
              </details> : <p className="py-1 text-sm text-slate-600">Choose any area on the layout. The streamer reviews your offer before it is reserved.</p>}
              {canOffer && <button type="button" className="mt-2 rounded-lg bg-sky-100 px-3 py-2 text-sm font-semibold text-sky-900"
                onClick={() => { setSelectedCategory(category); setSelectedPlacement(placement) }}>Make an offer</button>}
            </li>)}
          </ul>
          {next && placementStatus === 'ready' && <button type="button" className="rounded-lg bg-sky-100 px-4 py-2 font-semibold text-sky-900"
            onClick={() => { setPlacementStatus('loading'); setAfter(next) }}>Show more</button>}
        </section>
        {selectedPlacement && <OfferForm key={selectedPlacement.id} channelId={id} campaignId={campaignId} initialCategory={selectedCategory} placement={selectedPlacement}
          close={() => setSelectedPlacement(null)} />}
      </>}
    </main>
  )
}
