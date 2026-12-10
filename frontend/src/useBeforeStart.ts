import { useEffect, useState } from 'react'

export function useBeforeStart(startsAt: string | null) {
  const deadline = Date.parse(startsAt ?? '')
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!Number.isFinite(deadline)) return
    let timer: number | undefined
    const check = () => {
      window.clearTimeout(timer)
      refresh(value => value + 1)
      const remaining = deadline - Date.now()
      if (remaining > 0) timer = window.setTimeout(check, Math.min(remaining + 1, 60_000))
    }
    check()
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [deadline])
  return Number.isFinite(deadline) && deadline > Date.now()
}
