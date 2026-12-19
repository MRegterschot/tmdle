import { describe, expect, it } from "vitest"
import {
  categoryGrid,
  categorySquare,
  dailyShareText,
  encodeResult,
  parseResult,
} from "@/lib/share"
import { SITE_URL } from "@/lib/site"

describe("share helpers", () => {
  it.each([
    [899, "🟦"],
    [900, "🟪"],
    [749, "🟩"],
    [750, "🟦"],
    [549, "🟨"],
    [550, "🟩"],
    [349, "🟥"],
    [350, "🟨"],
    [149, "⬛"],
    [150, "🟥"],
  ] as const)("maps category score %i", (points, expected) => {
    expect(categorySquare(points)).toBe(expected)
  })

  it("creates one square for each of nine categories", () => {
    expect(
      categoryGrid({
        categories: Array.from({ length: 9 }, () => ({ points: 0 })),
      } as never)
    ).toBe("⬛".repeat(9))
  })

  it("formats the daily share text", () => {
    const score = {
      total: 4500,
      categories: Array.from({ length: 9 }, () => ({ points: 500 })),
      badgeTotal: 0,
      badges: [],
    } as never
    const text = dailyShareText({
      number: 12,
      score,
      mapId: 42,
    })

    expect(text).toContain("TMdle Daily #12")
    expect(text).not.toContain("points")
    expect(text).not.toContain("🗺️")
    expect(text).not.toContain("**")
    expect(text).not.toContain("🏅")
    expect(text.split("\n").at(-1)).toBe(
      `${SITE_URL}/map/42/${"dw".repeat(9)}0`
    )
  })

  it("round-trips the points breakdown through the link", () => {
    const categories = [0, 35, 36, 1000, 500, 1, 999, 250, 7]
    for (const badgeTotal of [0, 250, 46_655, 100_000]) {
      const total = categories.reduce((a, b) => a + b, badgeTotal)
      const code = encodeResult({
        categories: categories.map((points) => ({ points })),
        badgeTotal,
      } as never)
      expect(parseResult(code)).toEqual({ categories, badgeTotal, total })
    }
  })

  it.each([
    "",
    "2500",
    "0".repeat(18),
    "0".repeat(20),
    "zz" + "0".repeat(17),
    "DW".repeat(9) + "0",
    "0".repeat(18) + "zzzzz",
  ])("rejects the invalid result %j", (value) => {
    expect(parseResult(value)).toBeNull()
  })
})
