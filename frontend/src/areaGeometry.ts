import type { Rectangle } from './StreamAreaPicker'

export function resizeArea(area: Rectangle, field: keyof Rectangle, percent: number, bounds: Rectangle): Rectangle {
  const next = { ...area, [field]: Math.round(percent * 100) }
  next.width = Math.max(1, Math.min(bounds.width, next.width))
  next.height = Math.max(1, Math.min(bounds.height, next.height))
  next.x = Math.max(bounds.x, Math.min(bounds.x + bounds.width - next.width, next.x))
  next.y = Math.max(bounds.y, Math.min(bounds.y + bounds.height - next.height, next.y))
  return next
}
