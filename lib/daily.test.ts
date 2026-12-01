import { describe, expect, it } from "vitest"
import {
  candidateIds,
  dailyNumber,
  isValidDate,
  maxIdFor,
  mulberry32,
} from "@/lib/daily"

describe("daily helpers", () => {
  it("generates deterministic, distinct date candidates", () => {
    const first = candidateIds("2026-12-01")
    expect(first).toEqual(candidateIds("2026-12-01"))
    expect(first).not.toEqual(candidateIds("2026-12-02"))
    expect(first).toHaveLength(40)
    expect(new Set(first).size).toBe(first.length)
    expect(first.every((id) => id >= 1 && id <= maxIdFor("2026-12-01"))).toBe(
      true
    )
  })

  it("numbers dates and grows the available ID range", () => {
    expect(dailyNumber("2026-12-01")).toBe(1)
    expect(maxIdFor("2026-12-02")).toBeGreaterThan(maxIdFor("2026-12-01"))
  })

  it("validates calendar dates", () => {
    expect(isValidDate("2026-13-40")).toBe(false)
    expect(isValidDate("abc")).toBe(false)
  })

  it("produces a repeatable sequence in [0, 1)", () => {
    const sequence = () => Array.from({ length: 10 }, mulberry32(42))
    expect(sequence()).toEqual(sequence())
    expect(sequence().every((value) => value >= 0 && value < 1)).toBe(true)
  })
})
