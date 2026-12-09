import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { resizeArea } from './areaGeometry'

type Point = { x: number; y: number }
export type Rectangle = Point & { width: number; height: number }

const canvasSize = 10000
const wholeCanvas = { x: 0, y: 0, width: canvasSize, height: canvasSize }

export function StreamAreaPicker({ area, onChange, zone, occupied = [], disabled = false }: {
  area: Rectangle | null
  onChange: (area: Rectangle | null) => void
  zone?: Rectangle | null
  occupied?: Rectangle[]
  disabled?: boolean
}) {
  const anchor = useRef<(Point & { pointerId: number }) | null>(null)
  const limits = zone ?? wholeCanvas

  function point(event: PointerEvent<SVGSVGElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.round((event.clientX - bounds.left) / bounds.width * canvasSize),
      y: Math.round((event.clientY - bounds.top) / bounds.height * canvasSize),
    }
  }

  function draw(event: PointerEvent<SVGSVGElement>) {
    const start = anchor.current
    if (!start || start.pointerId !== event.pointerId || disabled) return
    const end = point(event)
    const x = Math.max(limits.x, Math.min(limits.x + limits.width, end.x))
    const y = Math.max(limits.y, Math.min(limits.y + limits.height, end.y))
    const width = Math.abs(x - start.x)
    const height = Math.abs(y - start.y)
    onChange(width && height ? { x: Math.min(start.x, x), y: Math.min(start.y, y), width, height } : null)
  }

  return <div className="space-y-3">
    <svg viewBox="0 0 10000 10000" preserveAspectRatio="none" aria-label="Stream layout"
    className={`block aspect-video w-full touch-none rounded-lg ${disabled ? '' : 'cursor-crosshair'} ${zone ? 'bg-slate-200' : 'bg-slate-100'}`}
    onPointerDown={event => {
      if (disabled || !event.isPrimary || event.button !== 0) return
      const start = point(event)
      if (start.x < limits.x || start.y < limits.y ||
          start.x > limits.x + limits.width || start.y > limits.y + limits.height) return
      anchor.current = { ...start, pointerId: event.pointerId }
      event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onPointerMove={draw}
    onPointerUp={draw}
    onLostPointerCapture={event => {
      if (anchor.current?.pointerId === event.pointerId) anchor.current = null
    }}>
    {zone && <rect {...zone} fill="#f0f9ff" stroke="#0369a1" strokeWidth="35" strokeDasharray="100 65" />}
    {occupied.map((reservation, index) => <rect key={index} {...reservation} fill="#fecaca" stroke="#b91c1c" strokeWidth="35" />)}
    {area && <rect {...area} fill="#7dd3fc" fillOpacity=".65" stroke="#0369a1" strokeWidth="35" />}
    </svg>
    <fieldset disabled={disabled} className="space-y-2 text-sm">
      <legend className="mb-2 font-medium">Selected area</legend>
      {area ? <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['x', 'y', 'width', 'height'] as const).map(field => <label key={field} className="block text-slate-600">
            {{ x: 'Left (%)', y: 'Top (%)', width: 'Width (%)', height: 'Height (%)' }[field]}
            <AreaField value={area[field] / 100} minimum={field === 'width' || field === 'height' ? 0.01 : 0}
              commit={value => {
                const next = resizeArea(area, field, value, limits)
                onChange(next)
                return next[field] / 100
              }} />
          </label>)}
        </div>
        <p className="text-xs text-slate-500">Percentages of the full layout. Changes stay inside the allowed area.</p>
        <button type="button" className="text-sky-800 underline disabled:opacity-50" onClick={() => onChange(null)}>Clear selection</button>
      </> : <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 font-medium disabled:opacity-50"
        onClick={() => onChange({ x: limits.x, y: limits.y,
          width: Math.max(1, Math.round(limits.width / 4)), height: Math.max(1, Math.round(limits.height / 4)) })}>Add area</button>}
    </fieldset>
  </div>
}

function AreaField({ value, minimum, commit }: { value: number; minimum: number; commit: (value: number) => number }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  return <input type="number" step="0.01" min={minimum} max={100} value={text}
    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
    onChange={event => setText(event.target.value)}
    onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }}
    onBlur={event => {
      const entered = event.currentTarget.valueAsNumber
      setText(String(Number.isFinite(entered) ? commit(entered) : value))
    }} />
}
