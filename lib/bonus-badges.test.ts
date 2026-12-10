import { describe, expect, it } from "vitest"
import { BONUS_GROUPS, earnedComboBadges } from "@/lib/bonus-badges"
import { ALL_BADGES, scoreMap, type CategoryResult } from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"

const now = Date.UTC(2024, 5, 15, 12)
// Earns no bonus badge itself
const base = {
  MapId: 123_578,
  Name: "Quiet road",
  GbxMapName: "Quiet road",
  Authors: [{ User: { UserId: 1, Name: "Builder" }, Role: "Author" }],
  Tags: [{ TagId: 1, Name: "Tech", Color: "" }],
  UploadedAt: "2023-02-07T14:30:00.5",
  UpdatedAt: "2023-02-07T14:30:00.5",
  Length: 40_123,
  AwardCount: 1,
  DownloadCount: 500,
  CommentCount: 0,
  OnlineWR: null,
  VehicleName: "CarSport",
  Mood: "Day",
  MapType: "TM_Race",
  Difficulty: 1,
  AuthorBeaten: true,
  OnlineRecordCount: 50,
  ReplayCount: 0,
  VideoCount: 0,
  Images: [],
  HasThumbnail: false,
  Medals: { Author: 40_123 },
  EmbeddedObjectsCount: 0,
  DisplayCost: 1000,
  Laps: 1,
} satisfies TmxMap

const earned = (overrides: Partial<TmxMap>) =>
  scoreMap({ ...base, ...overrides }, now).badges.map((b) => b.id)

const id = (MapId: number): Partial<TmxMap> => ({ MapId })
const named = (Name: string): Partial<TmxMap> => ({ Name })
const at = (Author: number): Partial<TmxMap> => ({ Medals: { Author } })
const on = (date: string): Partial<TmxMap> => ({
  UploadedAt: date,
  UpdatedAt: date,
})
const wr = (RecordTime: number): Partial<TmxMap> => ({
  OnlineWR: { DisplayName: "x", RecordTime, User: null },
})

// badge id -> [maps that earn it, maps that just miss]
const CASES: Record<string, [Partial<TmxMap>[], Partial<TmxMap>[]]> = {
  threeOfAKind: [[id(122_258)], [id(122_578), id(122_255), id(122_228)]],
  fullHouse: [[id(122_255), id(222_555)], [id(122_258)]],
  fourOfAKind: [[id(122_228), id(222_222)], [id(122_258)]],
  straight: [
    [id(123_458), id(187_650)],
    [id(123_578), id(289_013)],
  ],
  jackpot: [[id(177_735)], [id(177_375)]],
  blackjack: [[id(123_456)], [id(123_457)]],
  prime: [[id(104_729)], [id(104_730)]],
  square: [[id(250_000)], [id(250_001)]],
  oddball: [[id(135_797)], [id(135_798)]],
  evenSteven: [[id(246_802)], [id(246_803)]],
  upsideDown: [
    [id(169_691), id(1961)],
    [id(169_961), id(12_321), id(88)],
  ],
  agent: [[id(100_735)], [id(107_035)]],
  notFound: [[id(140_435)], [id(144_035)]],
  onTheDot: [[at(38_000)], [at(38_001)]],
  tripleTick: [[at(38_777)], [at(38_000), at(38_778)]],
  timeLoop: [
    [at(24_542), at(105_541)],
    [at(24_543), at(727)],
  ],
  theAnswer: [[at(42_999)], [at(43_000)]],
  minuteMan: [[at(60_500), at(59_500)], [at(60_501)]],
  pi: [[at(31_415), at(3_142), at(194_159)], [at(31_515)]],
  dejaVu: [[{ ...at(40_123), ...wr(38_123) }], [wr(40_123), wr(38_124), {}]],
  writtenInTheStars: [[at(35_100)], [at(5_100), at(41_100)]],
  shouting: [[named("ICY ROAD 3")], [named("ICY"), named("12345")]],
  minimalist: [[named("ice"), named("﻿#46x")], [named("tracks")]],
  novelist: [[named("a".repeat(40))], [named("a".repeat(39))]],
  alliteration: [
    [named("Dusty devil")],
    [named("Dusty road"), named("Dusty"), named("Dusty dusty")],
  ],
  vowelless: [
    [named("Shrt Tch")],
    [named("Short Tch"), named("Crté"), named("трек"), named("12")],
  ],
  mirrorWord: [[named("Next Level")], [named("kek"), named("aaaa")]],
  alphabetSoup: [[named("abcdefghijklmno")], [named("abcdefghijklmn")]],
  sequel: [
    [named("Sky Rage 2"), named("Sky II")],
    [named("Summer - 02"), named("Sky 12"), named("Sky v1.2")],
  ],
  question: [[named("Why?")], [named("Why")]],
  shipIt: [[named("Hello Test")], [named("The Greatest")]],
  egoTrip: [[named("A road by builder")], [named("A road")]],
  snackBreak: [[named("Zone Orange"), named("Pizzas")], [named("Pier")]],
  petDay: [[named("Leap Frogs")], [named("Category")]],
  liar: [
    [{ ...named("Easy run"), Difficulty: 3 }],
    [named("Easy run"), { ...named("Uneasy run"), Difficulty: 3 }],
  ],
  anniversary: [
    [on("2022-06-15T14:00:00")],
    [on("2024-06-15T10:00:00"), on("2022-06-14T14:00:00")],
  ],
  friday13: [[on("2023-01-13T14:00:00")], [on("2023-02-13T14:00:00")]],
  spooky: [[on("2022-10-31T14:00:00")], [on("2022-10-30T14:00:00")]],
  christmas: [[on("2022-12-25T14:00:00")], [on("2022-12-27T14:00:00")]],
  newYear: [[on("2022-01-01T14:00:00")], [on("2022-01-02T14:00:00")]],
  aprilFools: [[on("2022-04-01T14:00:00")], [on("2022-04-02T14:00:00")]],
  leapDay: [[on("2024-02-29T14:00:00")], [on("2024-02-28T14:00:00")]],
  insomniac: [[on("2022-03-02T04:59:59")], [on("2022-03-02T05:00:00")]],
  makeAWish: [
    [on("2022-03-02T11:11:40"), on("2022-03-02T22:22:00")],
    [on("2022-03-02T11:12:00")],
  ],
  teamwork: [[{ Authors: [...base.Authors, ...base.Authors] }], [{}]],
  chatty: [[{ CommentCount: 5 }], [{ CommentCount: 4 }]],
  drama: [
    [{ CommentCount: 2 }],
    [
      { CommentCount: 2, AwardCount: 2 },
      { CommentCount: 1, AwardCount: 0 },
    ],
  ],
  hiddenGem: [
    [{ AwardCount: 3, DownloadCount: 149 }],
    [{ AwardCount: 3, DownloadCount: 150 }],
  ],
  perfectionist: [
    [{ UpdatedAt: "2024-03-01T00:00:00" }],
    [{ UpdatedAt: "2023-12-01T00:00:00" }],
  ],
  heavyweight: [[{ DisplayCost: 15_000 }], [{ DisplayCost: 14_999 }]],
  twins: [
    [{ DownloadCount: 50 }],
    [{ DownloadCount: 0, OnlineRecordCount: 0 }, {}],
  ],
}

describe("bonus badges", () => {
  const bonusIds = BONUS_GROUPS.flatMap((g) => g.badges.map((b) => b.id))

  it("has a case for every bonus badge", () => {
    expect(Object.keys(CASES).sort()).toEqual([...bonusIds].sort())
  })
  it("keeps badge ids unique", () => {
    expect(new Set(ALL_BADGES.map((b) => b.id)).size).toBe(ALL_BADGES.length)
  })
  it("gives the base map no bonus badge", () => {
    expect(earned({}).filter((b) => bonusIds.includes(b))).toEqual([])
  })
  it.each(Object.entries(CASES))("%s", (badge, [hits, misses]) => {
    for (const map of hits) expect(earned(map)).toContain(badge)
    for (const map of misses) expect(earned(map)).not.toContain(badge)
  })
  it("survives missing names, authors and times", () => {
    const sparse = {
      ...base,
      Name: null,
      Authors: null,
      Medals: null,
      Length: 0,
    } as unknown as TmxMap
    expect(() => scoreMap(sparse, now)).not.toThrow()
  })
})

describe("combo badges", () => {
  const combos = (points: number[], badgeCount = 1) =>
    earnedComboBadges({
      categories: points.map((p) => ({ points: p }) as CategoryResult),
      badgeCount,
    }).map((b) => b.id)

  it("rewards badge count, maxed, zero and balanced categories", () => {
    expect(combos([500], 6)).toEqual(["combo"])
    expect(combos([500], 5)).toEqual([])
    expect(combos([1000])).toEqual(["maxedOut"])
    expect(combos([0, 0, 0, 0])).toEqual(["flatline"])
    expect(combos([0, 0, 0])).toEqual([])
    expect(combos(Array(7).fill(200))).toEqual(["allRounder"])
    expect(combos(Array(6).fill(200))).toEqual([])
  })
  it("only serves the nothing burger when no other badge was earned", () => {
    expect(combos([500], 0)).toEqual(["nothingBurger"])
    expect(combos([1000], 0)).toEqual(["maxedOut"])
  })
})
