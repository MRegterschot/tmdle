"use client"

import { useEffect, useState } from "react"

// Animates a number from 0 to target with an ease-out curve.
export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : duration
    let frame = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = ms ? Math.min(1, (t - start) / ms) : 1
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return value
}
