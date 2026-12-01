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
    expect(square(1799)).toBe("⬜")
    expect(square(1800)).toBe("🟩")
    expect(square(3800)).toBe("🟧")
  })

  it("includes title, formatted total, and badge count", () => {
    const result = shareText("Daily", [
      { total: 1234, badges: [{ id: "a" }, { id: "b" }] },
      { total: 2345, badges: [{ id: "c" }] },
    ] as never)
    expect(result).toContain("Daily")
    expect(result).toContain("3,579")
    expect(result).toContain("3 badges")
  })

  it.each([
    [899, "🟦"], [900, "🟪"], [749, "🟩"], [750, "🟦"],
    [549, "🟨"], [550, "🟩"], [349, "🟥"], [350, "🟨"],
    [149, "⬛"], [150, "🟥"],
  ] as const)("maps category score %i", (points, expected) => {
    expect(categorySquare(points)).toBe(expected)
  })

  it("creates one square for each of nine categories", () => {
    expect(categoryGrid({ categories: Array.from({ length: 9 }, () => ({ points: 0 })) } as never)).toBe("⬛".repeat(9))
  })

  it("formats daily shares for plain text and Discord", () => {
    const score = {
      total: 2500,
      categories: Array.from({ length: 9 }, () => ({ points: 500 })),
      badges: [],
    } as never
    const plain = dailyShareText({ number: 12, score, mapName: "Test Map" })
    const discord = dailyShareText({ number: 12, score, mapName: "Test Map", discord: true })

    for (const result of [plain, discord]) {
      expect(result).toContain("🗺️ Test Map")
      expect(result.split("\n").at(-1)).toBe(SITE_URL)
      expect(result).not.toContain("🏅")
    }
    expect(plain).not.toContain("**")
    expect(discord).toContain("**TMdle Daily #12**")
    expect(discord).toContain("**2,500** points")
  })
})
