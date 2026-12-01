import { describe, expect, it } from "vitest"
import { shareText, square } from "@/lib/share"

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
})
