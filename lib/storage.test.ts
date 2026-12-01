import { describe, expect, it } from "vitest"
import {
  collectBadges,
  dailyStreak,
  finishRun,
  nextDailyIndex,
  type Stats,
} from "@/lib/storage"

const stats = (daily: Stats["daily"] = {}): Stats => ({
  runs: 0,
  best: 0,
  badges: {},
  daily,
})
const score = { badges: [{ id: "first" }] } as never

describe("storage helpers", () => {
  it("tracks the next daily map through rolls and restart", () => {
    expect(nextDailyIndex({ slots: [], restarts: 1, finished: false })).toBe(0)
    expect(
      nextDailyIndex({ slots: [0, 1], restarts: 1, finished: false })
    ).toBe(2)
    expect(
      nextDailyIndex({ slots: [0, 1], restarts: 0, finished: false })
    ).toBe(3)
  })

  it("counts finished daily streaks and breaks on gaps", () => {
    expect(
      dailyStreak(
        stats({
          "2026-11-30": { slots: [], restarts: 1, finished: true },
          "2026-12-01": { slots: [], restarts: 1, finished: true },
        }),
        "2026-12-01"
      )
    ).toBe(2)
    expect(
      dailyStreak(
        stats({
          "2026-11-29": { slots: [], restarts: 1, finished: true },
          "2026-11-30": { slots: [], restarts: 1, finished: true },
        }),
        "2026-12-01"
      )
    ).toBe(2)
    expect(
      dailyStreak(
        stats({
          "2026-11-29": { slots: [], restarts: 1, finished: true },
          "2026-11-27": { slots: [], restarts: 1, finished: true },
        }),
        "2026-12-01"
      )
    ).toBe(0)
  })

  it("collects new badge IDs once", () => {
    const first = collectBadges(stats(), score)
    expect(first.fresh).toEqual(["first"])
    expect(collectBadges(first.stats, score).fresh).toEqual([])
  })

  it("increments runs and preserves the best score", () => {
    expect(finishRun(stats(), 500)).toMatchObject({ runs: 1, best: 500 })
    expect(finishRun({ ...stats(), runs: 2, best: 900 }, 400)).toMatchObject({
      runs: 3,
      best: 900,
    })
  })
})
