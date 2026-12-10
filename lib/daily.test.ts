import { describe, expect, it } from "vitest"
import {
  candidateIds,
  dailyDate,
  dailyNumber,
  isValidDate,
  maxIdFor,
  msUntilNextDaily,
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

  it.each([
    ["winter", "2026-12-11T22:59:59Z", "2026-12-11", "2026-12-12"],
    ["summer", "2027-07-01T21:59:59Z", "2027-07-01", "2027-07-02"],
  ])("resets at local midnight in %s", (_, before, today, next) => {
    const now = new Date(before)
    expect(dailyDate(now)).toBe(today)
    expect(msUntilNextDaily(now)).toBe(1000)
    expect(dailyDate(new Date(now.getTime() + 1000))).toBe(next)
  })

  it.each([
    ["2027-03-27T23:00:00Z", 23],
    ["2027-10-30T22:00:00Z", 25],
    ["2026-12-31T23:00:00Z", 24],
  ])("counts down the whole day from %s", (start, hours) => {
    expect(msUntilNextDaily(new Date(start))).toBe(hours * 3_600_000)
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
