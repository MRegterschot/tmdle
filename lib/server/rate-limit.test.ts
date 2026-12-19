import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { createLimiter } from "@/lib/server/rate-limit"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test("spaces out a burst in call order", async () => {
  const limit = createLimiter(500)
  const start = performance.now()
  const starts: [number, number][] = []
  for (let i = 0; i < 4; i++)
    void limit().then(() => starts.push([i, performance.now() - start]))

  await vi.advanceTimersByTimeAsync(2000)
  expect(starts).toEqual([
    [0, 0],
    [1, 500],
    [2, 1000],
    [3, 1500],
  ])
})

test("doesn't delay a call after an idle period", async () => {
  const limit = createLimiter(500)
  await limit()
  await vi.advanceTimersByTimeAsync(600)
  const before = performance.now()
  await limit()
  expect(performance.now()).toBe(before)
})
