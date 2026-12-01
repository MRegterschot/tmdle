"use client"

import { useEffect, useRef, useState } from "react"

// Animates a number from its previous value to target with an ease-out curve.
export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : duration
    const start = performance.now()
    const origin = from.current
    let frame = 0
    const tick = (t: number) => {
      const p = ms ? Math.min(1, (t - start) / ms) : 1
      const next = Math.round(origin + (target - origin) * (1 - (1 - p) ** 3))
      from.current = next
      setValue(next)
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}
