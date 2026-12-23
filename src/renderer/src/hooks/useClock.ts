import { useEffect, useState } from 'react'

function formatTime(date: Date, withSeconds: boolean): string {
  const h = date.getHours()
  const m = date.getMinutes()
  const s = date.getSeconds()
  const hh = String(h).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return withSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`
}

export function useClock(withSeconds = true): string {
  const [text, setText] = useState(() => formatTime(new Date(), withSeconds))

  useEffect(() => {
    const tick = (): void => setText(formatTime(new Date(), withSeconds))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [withSeconds])

  return text
}
