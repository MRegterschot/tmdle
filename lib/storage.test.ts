import { describe, expect, it } from "vitest"
import {
  bestDaily,
  collectBadges,
  dailyStreak,
  type Stats,
} from "@/lib/storage"

import type { TmxMap } from "@/lib/tmx"

const map = { MapId: 1 } as TmxMap

const stats = (daily: Stats["daily"] = {}): Stats => ({
  badges: {},
  daily,
})
const score = { badges: [{ id: "first" }] } as never

describe("storage helpers", () => {
  it("counts finished daily streaks and breaks on gaps", () => {
    expect(
      dailyStreak(
        stats({
          "2026-11-30": { total: 1, map },
          "2026-12-01": { total: 1, map },
        }),
        "2026-12-01"
      )
    ).toBe(2)
    expect(
      dailyStreak(
        stats({
          "2026-11-29": { total: 1, map },
          "2026-11-30": { total: 1, map },
        }),
        "2026-12-01"
      )
    ).toBe(2)
    expect(
      dailyStreak(
        stats({
          "2026-11-29": { total: 1, map },
          "2026-11-27": { total: 1, map },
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

  it("finds the best daily score", () => {
    expect(bestDaily(stats())).toBe(0)
    expect(
      bestDaily(
        stats({
          "2026-11-30": { total: 900, map },
          "2026-12-01": { total: 400, map },
        })
      )
    ).toBe(900)
  })
})
