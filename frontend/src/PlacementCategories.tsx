import { useEffect, useState, type FormEvent } from 'react'
import { postJson } from './offerApi'

type Policy = { unrestricted: boolean; categories: string[] }
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50'

export function PlacementCategories({ id, version, active, onSaved, onBusy }: {
  id: string; version: number; active: boolean; onSaved: () => void; onBusy: (busy: boolean) => void
}) {
  const [policy, setPolicy] = useState<Policy | null>(null)
  const [unrestricted, setUnrestricted] = useState(true)
  const [categories, setCategories] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const path = '/api/placements/' + id + '/categories'

  useEffect(() => {
    const controller = new AbortController()
    fetch(path, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error()
        const saved: Policy = await response.json()
        if (controller.signal.aborted) return
        setPolicy(saved)
        setUnrestricted(saved.unrestricted)
        setCategories([...saved.categories].sort().join(', '))
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true) })
    return () => controller.abort()
  }, [path, retry])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!policy || active || busy) return
    const selected = unrestricted ? [] : [...new Set(categories.split(',').map(value => value.trim()).filter(Boolean))]
    if (!unrestricted && (!selected.length || selected.length > 20 || selected.some(value =>
      value.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)))) {
      setError('Enter 1–20 categories, using lowercase letters, numbers and hyphens. Each category can have up to 40 characters.')
      return
    }
    setBusy(true)
    onBusy(true)
    setError('')
    try {
      await postJson<Policy>(path, { unrestricted, categories: selected, expectedVersion: version }, 'PUT')
      onSaved()
    } catch (failure) {
      setError(failure instanceof Error && failure.message === '409'
        ? 'The placement changed or is published. Refresh before editing its categories.'
        : 'Could not save the category restrictions. Try again.')
    } finally { setBusy(false); onBusy(false) }
  }

  return <form className="space-y-3 border-t border-slate-200 pt-3 text-sm" onSubmit={save}>
    <h4 className="font-medium">Advertising categories</h4>
    {!policy && !loadError && <p role="status">Loading categories…</p>}
    {loadError && <p role="alert">Could not load categories. <button type="button" className="underline"
      onClick={() => { setLoadError(false); setRetry(value => value + 1) }}>Try again</button></p>}
    {policy && <fieldset disabled={busy || active} className="space-y-3">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={unrestricted} onChange={event => setUnrestricted(event.target.checked)} />
        Allow all advertising categories
      </label>
      {!unrestricted && <label className="block">Allowed categories
        <input className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" required
          value={categories} onChange={event => setCategories(event.target.value)} aria-describedby={'category-help-' + id} />
        <span id={'category-help-' + id} className="mt-1 block text-slate-600">Separate categories with commas, for example gaming, food, tech.</span>
      </label>}
      {!active && <button className={button + ' bg-sky-700 text-white'}>{busy ? 'Saving…' : 'Save categories'}</button>}
    </fieldset>}
    {active && <p className="text-slate-600">Unpublish to change advertising categories.</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </form>
}
