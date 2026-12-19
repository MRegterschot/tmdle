import { describe, expect, it } from "vitest"

import {
  judge,
  lineNumber,
  lineShareText,
  lineThumbnailUrl,
  searchLabel,
  type MapOption,
} from "@/lib/line"
import { SITE_URL } from "@/lib/site"

const answer = {
  uid: "a",
  name: "01",
  campaign: "Fall 2026",
  record: 12345,
  holder: "Driver",
}
const options = new Map<string, MapOption>([
  ["a", answer],
  ["b", { uid: "b", name: "02", campaign: "Fall 2026" }],
  ["c", { uid: "c", name: "03", campaign: "Summer 2026" }],
])

describe("line judging", () => {
  it.each([
    {},
    { record: 12345, holder: "Driver" },
    { record: 12345, holder: "Driver", season: "Fall" },
    { record: 12345, holder: "Driver", season: "Fall", year: "2026" },
    {
      record: 12345,
      holder: "Driver",
      season: "Fall",
      year: "2026",
      thumbnail: "blurred",
    },
    {
      record: 12345,
      holder: "Driver",
      season: "Fall",
      year: "2026",
      thumbnail: "clear",
    },
  ])("unlocks hints in order: %j", (hints) => {
    // The record and its holder unlock together
    const misses =
      Object.keys(hints).filter((key) => key !== "holder").length +
      (hints.thumbnail === "clear" ? 1 : 0)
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
      holder: "Driver",
      season: "Fall",
      year: "2026",
      thumbnail: "clear",
    })
    expect(lineShareText(7, result)).toBe(
      `TMdle Line #7 · 3/6\n🟥🟨🟩\n<${SITE_URL}/line>`
    )
  })

  it("loses on the sixth miss and reveals the answer and hints", () => {
    const result = judge(Array(6).fill("c"), answer, options)
    expect(result.status).toBe("lost")
    expect(result.answer?.uid).toBe("a")
    expect(result.hints).toEqual({
      record: 12345,
      holder: "Driver",
      season: "Fall",
      year: "2026",
      thumbnail: "clear",
    })
    expect(lineShareText(8, result)).toBe(
      `TMdle Line #8 · X/6\n🟥🟥🟥🟥🟥🟥\n<${SITE_URL}/line>`
    )
  })

  it("numbers consecutive days across month and year boundaries", () => {
    expect(
      ["2026-12-18", "2026-12-19", "2026-12-20", "2027-01-01"].map(lineNumber)
    ).toEqual([0, 1, 2, 14])
  })
})

describe("freeplay helpers", () => {
  it.each([[[]], [["b", "c"]]])(
    "reveals the answer and all hints when giving up: %j",
    (guesses) => {
      const result = judge(guesses, answer, options, true)
      expect(result.status).toBe("lost")
      expect(result.results).toHaveLength(guesses.length)
      expect(result.answer).toEqual({
        uid: "a",
        name: "01",
        campaign: "Fall 2026",
      })
      expect(result.hints).toEqual({
        record: 12345,
        holder: "Driver",
        season: "Fall",
        year: "2026",
        thumbnail: "clear",
      })
    }
  )

  it.each([
    [{ date: "2026-12-19" }, false, "date=2026-12-19&guesses=b%2Cc"],
    [{ id: "round" }, false, "id=round&guesses=b%2Cc"],
    [{ id: "round" }, true, "id=round&guesses=b%2Cc&gaveUp=1"],
  ] as const)("builds a thumbnail URL for %j", (ref, gaveUp, query) => {
    expect(lineThumbnailUrl(ref, ["b", "c"], gaveUp)).toBe(
      `/api/line/thumbnail?${query}`
    )
  })
})

describe("EMC maps", () => {
  const label = { uid: "l", name: "《label》", campaign: "EMC S1 2021 + S7" }
  const maps = new Map<string, MapOption>([
    ["l", label],
    ["e", { uid: "e", name: "Epoh", campaign: "EMC S1 2021" }],
    ["s", { uid: "s", name: "Sajs", campaign: "EMC S2 2022 + S7" }],
  ])

  it.each([
    [1, { record: 48072, holder: "Driver" }],
    [2, { record: 48072, holder: "Driver", year: "2021" }],
    [
      3,
      {
        record: 48072,
        holder: "Driver",
        year: "2021",
        season: "1 (reused in 7)",
      },
    ],
    [4, { thumbnail: "blurred" }],
    [5, { thumbnail: "clear" }],
  ])("unlocks the year before the season: %i misses", (misses, expected) => {
    const answer = { ...label, record: 48072, holder: "Driver" }
    const { hints } = judge(Array(misses).fill("s"), answer, maps)
    if (misses < 4) expect(hints).toEqual(expected)
    else expect(hints).toMatchObject(expected)
  })

  it("matches on the original season only", () => {
    const { results } = judge(["e", "s"], { ...label, record: 1 }, maps)
    expect(results.map((r) => r.sameCampaign)).toEqual([true, false])
  })
})

it("leaves the year out of EMC seasons in the search list only", () => {
  const shown = (campaign: string) =>
    searchLabel({ uid: "a", name: "", campaign })
  expect(shown("EMC S1 2021")).toBe("EMC S1")
  expect(shown("EMC S1 2021 + S7")).toBe("EMC S1 + S7")
  expect(shown("Fall 2026")).toBe("Fall 2026")
})
