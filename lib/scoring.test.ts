import { describe, expect, it } from "vitest"
import {
  BADGES,
  earnedBadgeIds,
  formatTime,
  countFormatCodes,
  medalFor,
  scoreCategories,
  scoreMap,
} from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"

const now = Date.UTC(2024, 0, 1)
const makeMap = (overrides: Partial<TmxMap> = {}): TmxMap => ({
  MapId: 12345,
  Name: "Test Map",
  GbxMapName: "Test Map",
  Authors: [],
  Tags: [{ TagId: 1, Name: "Tech", Color: "#fff" }],
  UploadedAt: "2023-01-01",
  UpdatedAt: "2023-01-01",
  Length: 40_000,
  AwardCount: 0,
  DownloadCount: 0,
  CommentCount: 0,
  OnlineWR: { DisplayName: "Driver", RecordTime: 40_500, User: null },
  VehicleName: "CarSport",
  Mood: "Day",
  MapType: "TM_Race",
  Difficulty: 1,
  AuthorBeaten: false,
  OnlineRecordCount: 0,
  ReplayCount: 0,
  VideoCount: 0,
  Images: [],
  HasThumbnail: false,
  Medals: { Author: 40_000 },
  EmbeddedObjectsCount: 0,
  DisplayCost: 0,
  Laps: 1,
  ...overrides,
})
const points = (map: TmxMap, id: string) =>
  scoreCategories(map, now).find((c) => c.id === id)!.points
const has = (id: keyof typeof BADGES, overrides: Partial<TmxMap>) =>
  earnedBadgeIds(makeMap(overrides), now).includes(id)

describe("format helpers", () => {
  it("formats times", () => {
    expect(formatTime(5719)).toBe("5.719")
    expect(formatTime(65432)).toBe("1:05.432")
  })
  it("counts formatting codes and ignores escaped dollars", () => {
    expect(countFormatCodes("$$f00 $f00 $o")).toBe(2)
  })
})

describe("categories", () => {
  it("keeps every category within 0..1000", () => {
    const categories = scoreCategories(
      makeMap({
        AwardCount: 1_000_000,
        DownloadCount: 1_000_000,
        Difficulty: 99,
        EmbeddedObjectsCount: 999,
        Images: Array(20).fill({}),
      }),
      now
    )
    expect(categories.every((c) => c.points >= 0 && c.points <= 1000)).toBe(
      true
    )
  })
  it("scores duration at 40 seconds and grows for short and long maps", () => {
    expect(points(makeMap(), "duration")).toBe(0)
    expect(
      points(makeMap({ Length: 5_000, Medals: { Author: 5_000 } }), "duration")
    ).toBeGreaterThan(0)
    expect(
      points(
        makeMap({ Length: 300_000, Medals: { Author: 300_000 } }),
        "duration"
      )
    ).toBeGreaterThan(0)
  })
  it("vintage grows with age, difficulty is 20 per level, speedrun needs a WR", () => {
    expect(
      points(makeMap({ UploadedAt: "2020-01-01" }), "vintage")
    ).toBeGreaterThan(points(makeMap(), "vintage"))
    expect(points(makeMap({ Difficulty: 3 }), "difficulty")).toBe(600)
    expect(points(makeMap({ OnlineWR: null }), "speedrun")).toBe(0)
  })
})

describe("badges", () => {
  const positives: Record<keyof typeof BADGES, Partial<TmxMap>> = {
    launchMonth: { UploadedAt: "2020-07-15" },
    fresh: { UploadedAt: "2023-12-20" },
    blink: { Length: 9_999, Medals: { Author: 9_999 } },
    marathon: { Length: 300_000, Medals: { Author: 300_000 } },
    hallOfFame: { AwardCount: 100 },
    crowdFavourite: { AwardCount: 20 },
    ghostTown: {},
    untouchable: { OnlineRecordCount: 10 },
    demolished: {
      OnlineWR: { DisplayName: "x", RecordTime: 30_000, User: null },
    },
    photoFinish: {
      OnlineWR: { DisplayName: "x", RecordTime: 39_990, User: null },
    },
    homeTurf: {
      Authors: [{ User: { UserId: 1, Name: "Driver" }, Role: "Author" }],
    },
    lunatic: { Difficulty: 4 },
    nightOwl: { Mood: "Night" },
    otherCar: { VehicleName: "Rally" },
    notARace: { MapType: "TM_Stunt" },
    multilap: { Laps: 2 },
    rainbow: { GbxMapName: "$f00$a00$b00$c00$d00$e00" },
    hoarder: { EmbeddedObjectsCount: 100 },
    tagSoup: {
      Tags: ["A", "B", "C", "D"].map((Name, TagId) => ({
        Name,
        TagId,
        Color: "",
      })),
    },
    kacky: { Tags: [{ Name: "Kacky", TagId: 1, Color: "" }] },
    lol: { Tags: [{ Name: "LOL", TagId: 1, Color: "" }] },
    rpg: { Tags: [{ Name: "RPG", TagId: 1, Color: "" }] },
    palindrome: { MapId: 121 },
    nice: { MapId: 169 },
    leet: { MapId: 1337 },
    milestone: { MapId: 20_000 },
  }
  it.each(Object.keys(BADGES) as (keyof typeof BADGES)[])("earns %s", (id) =>
    expect(has(id, positives[id])).toBe(true)
  )
  it("checks threshold negatives and award exclusivity", () => {
    expect(has("blink", { Length: 10_000, Medals: { Author: 10_000 } })).toBe(
      false
    )
    expect(
      has("marathon", { Length: 299_999, Medals: { Author: 299_999 } })
    ).toBe(false)
    expect(has("hallOfFame", { AwardCount: 99 })).toBe(false)
    expect(has("crowdFavourite", { AwardCount: 100 })).toBe(false)
    expect(
      has("demolished", {
        OnlineWR: { DisplayName: "x", RecordTime: 30_001, User: null },
      })
    ).toBe(false)
    expect(
      has("photoFinish", {
        OnlineWR: { DisplayName: "x", RecordTime: 39_989, User: null },
      })
    ).toBe(false)
    expect(has("palindrome", { MapId: 11 })).toBe(false)
    expect(has("milestone", { MapId: 19_999 })).toBe(false)
    expect(has("launchMonth", { UploadedAt: "2020-08-01" })).toBe(false)
    expect(has("launchMonth", { UploadedAt: "2020-06-30" })).toBe(false)
    expect(
      has("kacky", { Tags: [{ Name: "kacky", TagId: 1, Color: "" }] })
    ).toBe(true)
  })
  it("normalizes tag spaces and dashes for rarity", () => {
    expect(
      points(
        makeMap({ Tags: [{ Name: "NoGrip", TagId: 1, Color: "" }] }),
        "rarity"
      )
    ).toBe(
      points(
        makeMap({ Tags: [{ Name: "No Grip", TagId: 1, Color: "" }] }),
        "rarity"
      )
    )
  })
})

describe("score totals and medals", () => {
  it("adds category and badge totals", () => {
    const score = scoreMap(makeMap(), now)
    expect(score.total).toBe(score.categoryTotal + score.badgeTotal)
  })
  it.each([
    [14999, null],
    [15000, "bronze"],
    [17800, "silver"],
    [19800, "gold"],
    [21500, "author"],
    [26499, "author"],
    [26500, "champion"],
  ] as const)("run medal at %i", (total, id) => {
    expect(medalFor(total)?.id ?? null).toBe(id)
  })
  it.each([
    [2299, null],
    [2300, "bronze"],
    [3250, "silver"],
    [4200, "gold"],
    [5000, "author"],
    [7899, "author"],
    [7900, "champion"],
  ] as const)("daily medal at %i", (total, id) => {
    expect(medalFor(total, 1)?.id ?? null).toBe(id)
  })
})
