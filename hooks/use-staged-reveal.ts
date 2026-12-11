"use client"

import { useEffect, useRef, useState } from "react"

// Steps from 0 to `steps`, one step every `stepMs`; null stepMs reveals everything at once.
export function useStagedReveal(
  steps: number,
  stepMs: number | null,
  onDone?: () => void,
  // Called with the index of each item as it appears; skipped with reduced motion
  onStep?: (index: number) => void
) {
  const [step, setStep] = useState(stepMs === null ? steps : 0)
  const done = useRef(onDone)
  const stepped = useRef(onStep)
  useEffect(() => {
    done.current = onDone
    stepped.current = onStep
  })

  useEffect(() => {
    if (stepMs === null) return
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    let current = 0
    const id = setInterval(
      () => {
        current = reduced ? steps : current + 1
        setStep(current)
        if (!reduced) stepped.current?.(current - 1)
        if (current >= steps) {
          clearInterval(id)
          done.current?.()
        }
      },
      reduced ? 0 : stepMs
    )
    return () => clearInterval(id)
  }, [steps, stepMs])

  return step
}
