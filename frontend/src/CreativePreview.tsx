import { useState } from 'react'

export function CreativePreview({ src, label = 'Proposed creative' }: { src: string; label?: string }) {
  return <Preview key={src} src={src} label={label} />
}

function Preview({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  return <div className="space-y-2 rounded-lg bg-slate-100 p-2 text-sm">
    {failed ? <p role="alert">Could not load the creative. <button type="button" className="text-sky-800 underline"
      onClick={() => { setFailed(false); setAttempt(value => value + 1) }}>Retry creative</button></p>
      : <img key={attempt} src={src} alt={label} loading="lazy" className="max-h-48 w-full object-contain" onError={() => setFailed(true)} />}
    <a href={src} target="_blank" rel="noreferrer" className="inline-block font-medium text-sky-800 underline">Open creative</a>
  </div>
}
