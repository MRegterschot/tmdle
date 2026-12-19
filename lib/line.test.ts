import { describe, expect, it } from "vitest"

import { judge, lineNumber, lineShareText, type MapOption } from "@/lib/line"
import { SITE_URL } from "@/lib/site"

const answer = { uid: "a", name: "01", campaign: "Fall 2026", record: 12345 }
const options = new Map<string, MapOption>([
  ["a", answer],
  ["b", { uid: "b", name: "02", campaign: "Fall 2026" }],
  ["c", { uid: "c", name: "03", campaign: "Summer 2026" }],
])

describe("line judging", () => {
  it.each([
    {},
    { record: 12345 },
    { record: 12345, season: "Fall" },
    { record: 12345, season: "Fall", year: "2026" },
    { record: 12345, season: "Fall", year: "2026", thumbnail: "blurred" },
    { record: 12345, season: "Fall", year: "2026", thumbnail: "clear" },
  ])("unlocks hints in order: %j", (hints) => {
    const misses =
      Object.keys(hints).length + (hints.thumbnail === "clear" ? 1 : 0)
    const result = judge(Array(misses).fill("b"), answer, options)
    expect(result.hints).toEqual(hints)
    expect(result.status).toBe("playing")
    expect(result.answer).toBeNull()
  })

  it("marks campaign matches and wins with every hint revealed", () => {
    const result = judge(["c", "b", "a"], answer, options)
    expect(result.results).toEqual([
      { uid: "c", correct: false, sameCampaign: false },
      { uid: "b", correct: false, sameCampaign: true },
      { uid: "a", correct: true, sameCampaign: true },
    ])
    expect(result.status).toBe("won")
    expect(result.answer).toEqual({
      uid: "a",
      name: "01",
      campaign: "Fall 2026",
    })
    expect(result.hints).toEqual({
      record: 12345,
      season: "Fall",
      year: "2026",
      thumbnail: "clear",
    })
    expect(lineShareText(7, result)).toBe(
      `TMdle Line #7 · 3/6\n🟥🟨🟩\n${SITE_URL}/line`
    )
  })

  it("loses on the sixth miss and reveals the answer and hints", () => {
    const result = judge(Array(6).fill("c"), answer, options)
    expect(result.status).toBe("lost")
    expect(result.answer?.uid).toBe("a")
    expect(result.hints).toEqual({
      record: 12345,
      season: "Fall",
      year: "2026",
      thumbnail: "clear",
    })
    expect(lineShareText(8, result)).toBe(
      `TMdle Line #8 · X/6\n🟥🟥🟥🟥🟥🟥\n${SITE_URL}/line`
    )
  })

  it("numbers consecutive days across month and year boundaries", () => {
    expect(
      ["2026-12-18", "2026-12-19", "2026-12-20", "2027-01-01"].map(lineNumber)
    ).toEqual([0, 1, 2, 14])
  })
})
