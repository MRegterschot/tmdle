import { describe, expect, it } from "vitest"

import { createStore, SESSION_DAYS } from "@/lib/server/store"
import type { TmxMap } from "@/lib/tmx"

const store = () => {
  return createStore(":memory:")
}
const map = (id: number, name = `Map ${id}`, gbx = name) =>
  ({ MapId: id, Name: name, GbxMapName: gbx }) as TmxMap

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
