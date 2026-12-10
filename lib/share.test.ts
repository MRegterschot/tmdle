import { describe, expect, it } from "vitest"
import {
  categoryGrid,
  categorySquare,
  dailyShareText,
  shareText,
  square,
} from "@/lib/share"
import { SITE_URL } from "@/lib/site"

describe("share helpers", () => {
  it("maps scores to share squares", () => {
    expect(square(2299)).toBe("⬜")
    expect(square(2300)).toBe("🟩")
    expect(square(4800)).toBe("🟧")
  })

  it("includes title, formatted total, and badge count", () => {
    const result = shareText(
      "Daily",
      [
        { total: 1234, badges: [{ id: "a" }, { id: "b" }] },
        { total: 2345, badges: [{ id: "c" }] },
      ] as never,
      42
    )
    expect(result).toContain("Daily")
    expect(result).toContain(`${SITE_URL}/map/42`)
    expect(result).toContain("3,579")
    expect(result).toContain("3 badges")
  })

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
