import { describe, expect, it } from "vitest"
import { categoryGrid, categorySquare, dailyShareText } from "@/lib/share"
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
      total: 2500,
      categories: Array.from({ length: 9 }, () => ({ points: 500 })),
      badges: [],
    } as never
    const text = dailyShareText({
      number: 12,
      score,
      mapName: "Test Map",
      mapId: 42,
    })

    expect(text).toContain("TMdle Daily #12")
    expect(text).toContain("2,500 points")
    expect(text).toContain("🗺️ Test Map")
    expect(text).not.toContain("**")
    expect(text).not.toContain("🏅")
    expect(text.split("\n").at(-1)).toBe(`${SITE_URL}/map/42`)
  })
})
