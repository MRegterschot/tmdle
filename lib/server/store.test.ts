import { describe, expect, it } from "vitest"

import { createStore, SESSION_DAYS } from "@/lib/server/store"
import { scoreDaily } from "@/lib/scoring"
import { sharePath } from "@/lib/share"
import type { TmxMap } from "@/lib/tmx"

const store = () => {
  return createStore(":memory:")
}
const map = (id: number, name = `Map ${id}`, gbx = name) =>
  ({
    MapId: id,
    Name: name,
    GbxMapName: gbx,
    Authors: [],
    Tags: [],
    UploadedAt: "2023-01-01T00:00:00",
    UpdatedAt: "2023-01-01T00:00:00",
    Length: 40_000,
    AwardCount: 0,
    DownloadCount: 0,
    CommentCount: 0,
    OnlineWR: null,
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
  }) as TmxMap

describe("SQLite store", () => {
  it("creates players and updates their display name", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "First" })
    db.savePlayer({ accountId: "p1", name: "Updated" })
    const token = db.createSession("p1")
    expect(db.getSessionPlayer(token)?.name).toBe("Updated")
  })

  it("creates, looks up, expires, and deletes sessions", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    const now = 1_000_000
    const token = db.createSession("p1", now)
    expect(db.getSessionPlayer(token, now)).toEqual({
      accountId: "p1",
      name: "Player",
    })
    expect(
      db.getSessionPlayer(token, now + SESSION_DAYS * 86_400_000)
    ).toBeNull()
    db.deleteSession(token)
    expect(db.getSessionPlayer(token, now)).toBeNull()
  })

  it("keeps the first daily roll", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    expect(db.saveDaily("p1", "2026-12-11", 500, map(1))).toEqual({
      date: "2026-12-11",
      total: 500,
      map: map(1),
    })
    expect(db.saveDaily("p1", "2026-12-11", 900, map(2))).toEqual({
      date: "2026-12-11",
      total: 500,
      map: map(1),
    })
  })

  it("filters the today board by date", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    db.saveDaily("p1", "2026-12-10", 500, map(1))
    db.saveDaily("p1", "2026-12-11", 700, map(2))
    expect(
      db.getLeaderboard("today", "2026-12-11", null).entries
    ).toMatchObject([{ score: 700, days: 1, mapId: 2 }])
  })

  it("sums all time points, counts days, and chooses the best map", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    db.saveDaily("p1", "2026-12-10", 500, map(1))
    db.saveDaily("p1", "2026-12-11", 700, map(2))
    expect(db.getLeaderboard("all", "2026-12-11", null).entries).toMatchObject([
      { score: 1200, days: 2, mapId: 2, mapName: "Map 2" },
    ])
  })

  it("links each row to the roll it shows, scored on the day it was rolled", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    db.saveDaily("p1", "2026-12-01", 700, map(1))
    db.saveDaily("p1", "2026-12-11", 500, map(2))
    const path = (board: "today" | "all") =>
      db.getLeaderboard(board, "2026-12-11", null).entries[0].rollPath
    expect(path("today")).toBe(sharePath(2, scoreDaily(map(2), "2026-12-11")))
    expect(path("all")).toBe(sharePath(1, scoreDaily(map(1), "2026-12-01")))
  })

  it("finds the rolls of a map", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "One" })
    db.savePlayer({ accountId: "p2", name: "Two" })
    db.saveDaily("p1", "2026-12-10", 500, map(1))
    db.saveDaily("p2", "2026-12-11", 500, map(1))
    db.saveDaily("p1", "2026-12-11", 500, map(2))
    expect(db.getMapRolls(1)).toEqual([
      { player: "Two", date: "2026-12-11", map: map(1) },
      { player: "One", date: "2026-12-10", map: map(1) },
    ])
    expect(db.getMapRolls(3)).toEqual([])
  })

  it("uses competition ranks for ties", () => {
    const db = store()
    for (const [id, score] of [
      ["a", 100],
      ["b", 100],
      ["c", 50],
    ] as const) {
      db.savePlayer({ accountId: id, name: id })
      db.saveDaily(id, "2026-12-11", score, map(score))
    }
    expect(
      db
        .getLeaderboard("today", "2026-12-11", null)
        .entries.map((entry) => entry.rank)
    ).toEqual([1, 1, 3])
  })

  it("returns the signed-in player's row outside the top 50", () => {
    const db = store()
    for (let index = 0; index < 51; index++) {
      const id = `p${index}`
      db.savePlayer({ accountId: id, name: id })
      db.saveDaily(id, "2026-12-11", index === 0 ? 1 : 1000 - index, map(index))
    }
    const board = db.getLeaderboard("today", "2026-12-11", "p0")
    expect(board.entries).toHaveLength(50)
    expect(board.me).toMatchObject({ name: "p0", rank: 51, isMe: true })
  })

  it("returns an empty board when no player has rolled", () => {
    expect(store().getLeaderboard("today", "2026-12-11", null)).toEqual({
      entries: [],
      me: null,
      players: 0,
    })
  })

  it("falls back to Name when GbxMapName is empty", () => {
    const db = store()
    db.savePlayer({ accountId: "p1", name: "Player" })
    db.saveDaily("p1", "2026-12-11", 500, map(1, "Display", ""))
    expect(
      db.getLeaderboard("today", "2026-12-11", null).entries[0]?.mapName
    ).toBe("Display")
  })
})

describe("line store", () => {
  it("keeps the first puzzle and thumbnails while refreshing options", () => {
    const db = store()
    const answer = { uid: "a", name: "01", campaign: "Fall 2026", record: 1000 }
    const line = {
      answer,
      points: [[0, 0, 0, 10] as [number, number, number, number]],
    }
    const thumbnails = {
      clear: Buffer.from("clear"),
      blurred: Buffer.from("blurred"),
    }
    expect(db.getLine({ date: "2026-12-19" })).toBeNull()
    expect(db.getLineThumbnails({ date: "2026-12-19" })).toBeNull()
    expect(db.lineOptions()).toEqual([])
    expect(db.usedLineMaps()).toEqual(new Set())
    db.saveLine("2026-12-19", line, thumbnails)
    db.saveLineOptions([answer])
    expect(db.getLine({ date: "2026-12-19" })).toEqual(line)
    const other = { ...answer, uid: "b" }
    db.saveLine(
      "2026-12-19",
      { ...line, answer: other },
      { clear: Buffer.from("replacement"), blurred: Buffer.alloc(0) }
    )
    db.saveLineOptions([answer, other])
    expect(db.getLine({ date: "2026-12-19" })).toEqual(line)
    for (const kind of ["clear", "blurred"] as const)
      expect(
        Buffer.from(db.getLineThumbnails({ date: "2026-12-19" })![kind])
      ).toEqual(thumbnails[kind])
    expect(db.usedLineMaps()).toEqual(new Set(["a"]))
    expect(db.lineOptions()).toEqual([answer, other])
    db.saveLine("2026-12-20", { ...line, answer: other }, thumbnails)
    db.saveLineOptions([other])
    expect(db.usedLineMaps()).toEqual(new Set(["a", "b"]))
    expect(db.lineOptions()).toEqual([other])
  })
})

it("keeps stable map IDs and first data, separate from daily lines", () => {
  const db = store()
  const line = {
    answer: { uid: "a", name: "Map", campaign: "Fall 2026", record: 50 },
    points: [[0, 0, 0, 10] as [number, number, number, number]],
  }
  const thumbnails = {
    clear: Buffer.from("clear"),
    blurred: Buffer.from("blurred"),
  }
  expect(db.getMapLineId("a")).toBeNull()
  expect(db.savedMapLines()).toEqual([])
  expect(db.getLine({ id: "missing" })).toBeNull()
  expect(db.getLineThumbnails({ id: "missing" })).toBeNull()
  const id = db.saveMapLine(line, thumbnails)
  expect(
    db.saveMapLine(
      { ...line, answer: { ...line.answer, name: "Changed" } },
      { clear: Buffer.alloc(0), blurred: Buffer.alloc(0) }
    )
  ).toBe(id)
  expect(db.getMapLineId("a")).toBe(id)
  expect(db.getLine({ id })).toEqual(line)
  expect(db.savedMapLines()).toEqual(["a"])
  expect(db.usedLineMaps()).toEqual(new Set())
  for (const kind of ["clear", "blurred"] as const)
    expect(Buffer.from(db.getLineThumbnails({ id })![kind])).toEqual(
      thumbnails[kind]
    )
  expect(db.getLine({ date: id })).toBeNull()
  db.saveLine(
    id,
    { ...line, answer: { ...line.answer, uid: "daily" } },
    { clear: Buffer.from("daily"), blurred: Buffer.alloc(0) }
  )
  expect(db.getLine({ date: id })?.answer.uid).toBe("daily")
  expect(db.getLine({ id })).toEqual(line)
  expect(
    Buffer.from(db.getLineThumbnails({ date: id })!.clear).toString()
  ).toBe("daily")
  expect(Buffer.from(db.getLineThumbnails({ id })!.clear)).toEqual(
    thumbnails.clear
  )
})

describe("account line games", () => {
  it("replaces guesses and keeps accounts and dates separate", () => {
    const db = store()
    for (const accountId of ["a", "b"])
      db.savePlayer({ accountId, name: accountId })
    expect(db.getLineGame("a", "2026-12-19")).toBeNull()
    db.saveLineGame("a", "2026-12-19", ["1"], "playing")
    expect(db.getLineGame("a", "2026-12-19")).toEqual(["1"])
    db.saveLineGame("a", "2026-12-19", ["1", "0"], "won")
    db.saveLineGame("b", "2026-12-19", ["2"], "playing")
    db.saveLineGame("a", "2026-12-20", ["3"], "playing")
    expect(db.getLineGame("a", "2026-12-19")).toEqual(["1", "0"])
    expect(db.getLineGame("b", "2026-12-19")).toEqual(["2"])
    expect(db.getLineGame("a", "2026-12-20")).toEqual(["3"])
  })

  it("scores finished games, filters dates, and totals days and wins", () => {
    const db = store()
    for (const accountId of ["winner", "loser", "playing"])
      db.savePlayer({ accountId, name: accountId })
    db.saveLineGame("winner", "2026-12-18", ["0"], "won")
    db.saveLineGame("winner", "2026-12-19", ["1", "0"], "won")
    db.saveLineGame("winner", "2026-12-20", ["1"], "playing")
    db.saveLineGame("loser", "2026-12-18", ["0"], "won")
    db.saveLineGame(
      "loser",
      "2026-12-19",
      ["1", "2", "3", "4", "5", "6"],
      "lost"
    )
    db.saveLineGame("playing", "2026-12-19", ["1"], "playing")
    const today = db.getLineLeaderboard("today", "2026-12-19", "winner")
    expect(today.players).toBe(2)
    expect(today.entries).toMatchObject([
      { name: "winner", points: 5, guesses: 2, days: 1, wins: 1, isMe: true },
      { name: "loser", points: 0, guesses: null, days: 1, wins: 0 },
    ])
    expect(today.me).toEqual(today.entries[0])
    expect(
      db.getLineLeaderboard("all", "2026-12-19", null).entries
    ).toMatchObject([
      { name: "winner", points: 11, days: 2, wins: 2 },
      { name: "loser", points: 6, days: 2, wins: 1 },
    ])
  })

  it("shares ranks and orders tied players by finish time", () => {
    const db = store()
    for (const accountId of ["a", "b", "c"])
      db.savePlayer({ accountId, name: accountId })
    db.saveLineGame("a", "2026-12-19", ["0"], "won", 200)
    db.saveLineGame("b", "2026-12-19", ["0"], "won", 100)
    db.saveLineGame("c", "2026-12-19", ["1", "0"], "won", 50)
    for (const board of ["today", "all"] as const)
      expect(
        db.getLineLeaderboard(board, "2026-12-19", null).entries
      ).toMatchObject([
        { name: "b", rank: 1, points: 6 },
        { name: "a", rank: 1, points: 6 },
        { name: "c", rank: 3, points: 5 },
      ])
  })

  it.each(["today", "all"] as const)(
    "limits %s to 50 but returns me and the full count",
    (board) => {
      const db = store()
      for (let i = 0; i < 51; i++) {
        const accountId = `p${i}`
        db.savePlayer({ accountId, name: accountId })
        db.saveLineGame(
          accountId,
          "2026-12-19",
          i ? ["0"] : ["1", "0"],
          "won",
          i
        )
      }
      const result = db.getLineLeaderboard(board, "2026-12-19", "p0")
      expect(result.entries).toHaveLength(50)
      expect(result.entries.every((entry) => !entry.isMe)).toBe(true)
      expect(result.me).toMatchObject({ name: "p0", rank: 51, isMe: true })
      expect(result.players).toBe(51)
    }
  )

  it.each(["today", "all"] as const)("returns an empty %s board", (board) => {
    expect(store().getLineLeaderboard(board, "2026-12-19", null)).toEqual({
      entries: [],
      me: null,
      players: 0,
    })
  })
})
