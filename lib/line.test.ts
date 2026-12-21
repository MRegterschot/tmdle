import { describe, expect, it } from "vitest"

import {
  categoryOf,
  isLineCategory,
  judge,
  lineNumber,
  lineShareText,
  lineThumbnailUrl,
  sameCampaignLabel,
  searchLabel,
  type MapOption,
  type SurfaceRun,
} from "@/lib/line"
import { SITE_URL } from "@/lib/site"

const surfaces: SurfaceRun[] = [
  ["asphalt", 8],
  ["dirt", 2],
]
const answer = {
  uid: "a",
  name: "01",
  campaign: "Fall 2026",
  record: 12345,
  holder: "Driver",
  surfaces,
}
const options = new Map<string, MapOption>([
  ["a", answer],
  ["b", { uid: "b", name: "02", campaign: "Fall 2026" }],
  ["c", { uid: "c", name: "03", campaign: "Summer 2026" }],
])

describe("line judging", () => {
  it("unlocks one step of hints per miss", () => {
    const hints = [0, 1, 2, 3, 4, 5].map((misses) => {
      const result = judge(Array(misses).fill("b"), answer, options)
      expect(result.status).toBe("playing")
      expect(result.answer).toBeNull()
      return result.hints
    })
    const record = { record: 12345, holder: "Driver" }
    const surface = { ...record, surfaces }
    const season = { ...surface, season: "Fall" }
    const year = { ...season, year: "2026", thumbnail: "blurred" }
    const clear = { ...year, thumbnail: "clear" }
    expect(hints).toEqual([{}, record, surface, season, year, clear])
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
      surfaces,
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
      surfaces,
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
        surfaces,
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

  it("unlocks the year before the season", () => {
    const emc = { ...label, record: 48072, surfaces }
    const hints = [1, 2, 3, 4, 5].map(
      (misses) => judge(Array(misses).fill("s"), emc, maps).hints
    )
    const surface = { record: 48072, surfaces }
    const year = { ...surface, year: "2021" }
    const season = { ...year, season: "1 (reused in 7)", thumbnail: "blurred" }
    const clear = { ...season, thumbnail: "clear" }
    expect(hints).toEqual([{ record: 48072 }, surface, year, season, clear])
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

it.each(["Fall 2026", "EMC S1 2021"])(
  "reveals the track from the fifth miss for %s",
  (campaign) => {
    const track = { blocks: [], strips: [] }
    const map = { ...answer, campaign, track }
    for (let misses = 0; misses <= 6; misses++) {
      const hints = judge(Array(misses).fill("b"), map, options).hints
      if (misses < 5) expect(hints).not.toHaveProperty("track")
      else expect(hints.track).toEqual(track)
    }
  }
)

describe("line categories", () => {
  it.each([
    ["Fall 2026", "seasonal", "Fall 2026"],
    ["EMC S1 2021", "emc", "EMC S1"],
    ["EMC S1 2021 + S7", "emc", "EMC S1 + S7"],
    ["TMGL Fall 2020", "tmgl", "Fall 2020"],
    ["TMWT 2023 Stage 1", "tmwt", "2023 Stage 1"],
    ["TMWT 2024", "tmwt", "2024"],
    ["TMWC 2021", "tmwc", "2021"],
    ["Weekly Shorts 2026 Week 106", "shorts", "Week 106"],
    ["Red Bull Faster 2025", "faster", "2025"],
    ["XPEVO 2024", "xpevo", "2024"],
  ])("classifies and labels %s", (campaign, category, label) => {
    const map = { ...answer, campaign }
    expect(categoryOf(map)).toBe(category)
    expect(searchLabel(map)).toBe(label)
  })

  it.each([
    ["seasonal", "season"],
    ["emc", "season"],
    ["tmgl", "season"],
    ["tmwt", "stage"],
    ["tmwc", "year"],
    ["shorts", "week"],
  ] as const)(
    "accepts %s and describes campaign matches",
    (category, label) => {
      expect(isLineCategory(category)).toBe(true)
      expect(sameCampaignLabel(category)).toBe(label)
    }
  )

  it.each([undefined, null, "", "TMGL", "unknown", 1, {}, []])(
    "rejects an invalid category: %j",
    (value) => expect(isLineCategory(value)).toBe(false)
  )

  it.each([
    ["TMGL Fall 2020", { season: "Fall" }, { year: "2020" }],
    ["TMWT 2023 Stage 1", { year: "2023" }, { season: "Stage 1" }],
    ["TMWT 2024", { year: "2024" }, { season: "None" }],
    ["TMWC 2021", { year: "2021" }, {}],
    ["Weekly Shorts 2026 Week 106", { year: "2026" }, { season: "Week 106" }],
  ])("unlocks hints in campaign order for %s", (campaign, first, second) => {
    const map = { ...answer, campaign }
    const hints = [0, 1, 2, 3, 4, 5].map(
      (misses) => judge(Array(misses).fill("b"), map, options).hints
    )
    const record = { record: 12345, holder: "Driver" }
    const surface = { ...record, surfaces }
    const initial = { ...surface, ...first }
    const blurred = { ...initial, ...second, thumbnail: "blurred" }
    expect(hints).toEqual([
      {},
      record,
      surface,
      initial,
      blurred,
      { ...blurred, thumbnail: "clear" },
    ])
    if (campaign === "TMWC 2021") {
      for (const hint of hints) expect(hint).not.toHaveProperty("season")
    }
  })
})
