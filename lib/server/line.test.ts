import { deflateSync } from "node:zlib"
import sharp from "sharp"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { CampaignMap, Run } from "@/lib/server/nadeo-services"

vi.mock("@/lib/server/nadeo-services", () => ({
  connect: vi.fn(),
  download: vi.fn(),
}))
vi.mock("@/lib/server/nadeo", () => ({ fetchDisplayName: vi.fn() }))
import { fetchDisplayName } from "@/lib/server/nadeo"
import { connect, download } from "@/lib/server/nadeo-services"

const int = (value: number) => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value)
  return b
}
const byte = (value: number) => Buffer.from([value])
const blob = (b: Buffer) => Buffer.concat([int(b.length), b])
const sample = (x: number) => {
  const b = Buffer.alloc(67)
  b.writeFloatLE(x, 47)
  b.writeFloatLE(x + 1, 51)
  b.writeFloatLE(-x, 55)
  b.writeInt16LE(1000, 65)
  return b
}
// Each recorded thing has two samples, from its start time and `gaps` apart
const record = (version: number, gaps = [50, 50, 50], starts = [0, 0, 0]) => {
  const classes = [0x0a018000, 123]
  const parts = [Buffer.alloc(8), int(classes.length)]
  for (const id of classes)
    parts.push(int(id), Buffer.alloc(12), blob(Buffer.alloc(0)), int(0))
  parts.push(int(0), byte(1))
  for (const [n, classIndex] of [0, 1, 0].entries()) {
    const [gap, start] = [gaps[n], starts[n]]
    const rows = [sample(1 + classIndex), sample(3 + classIndex)]
    parts.push(int(classIndex), Buffer.alloc(16))
    if (version === 10) {
      rows.forEach((row, i) =>
        parts.push(byte(1), int(start + i * gap), blob(row))
      )
      parts.push(byte(0))
    } else {
      parts.push(int(2), int(67), int(start), int(gap))
      for (let column = 0; column < 67; column++)
        parts.push(
          byte(rows[0][column]),
          byte((rows[1][column] - rows[0][column]) & 255)
        )
    }
    parts.push(byte(1), byte(0))
  }
  parts[parts.length - 2] = byte(0)
  const raw = Buffer.concat(parts)
  const compressed = deflateSync(raw)
  return Buffer.concat([
    int(0x0911f000),
    int(version),
    int(raw.length),
    blob(compressed),
  ])
}
const file = (body: Buffer, size?: number) => {
  const header = Buffer.alloc(25)
  header.write("GBX")
  header[5] = 0x42
  header[7] = size === undefined ? 0x55 : 0x43
  return Buffer.concat([
    header,
    ...(size === undefined ? [] : [int(size), int(body.length)]),
    body,
  ])
}

const mapFile = () =>
  file(
    Buffer.concat([
      int(0x0304300d),
      int(3),
      int(0xffffffff),
      int(0xffffffff),
      int(0xffffffff),
      int(0x03043011),
      int(0xffffffff),
      int(0x0304301f),
      int(0xffffffff),
      int(0xffffffff),
      int(0xffffffff),
      int(0),
      int(0xffffffff),
      int(0xffffffff),
      int(0xffffffff),
      int(32),
      int(32),
      int(32),
      int(0),
      int(6),
      int(0),
      int(0),
    ])
  )

const maps: CampaignMap[] = Array.from({ length: 7 }, (_, i) => ({
  uid: String(i),
  name: `Map ${i}`,
  campaign: "Fall 2026",
  mapId: `map-${i}`,
  thumbnailUrl: `image-${i}`,
  fileUrl: `map-file-${i}`,
  hasClones: false,
}))
const line = (uid = "0") => ({
  answer: { ...maps[Number(uid)], record: 50 },
  points: [[0, 0, 0, 10] as [number, number, number, number]],
})
const thumbnails = { clear: Buffer.from("clear"), blurred: Buffer.from("blur") }
let server: typeof import("@/lib/server/line")
let db: ReturnType<typeof import("@/lib/server/store").getStore>
let checkGuesses: typeof server.checkGuesses
const campaignMaps = vi.fn<() => Promise<CampaignMap[]>>()
const topRuns = vi.fn<() => Promise<Run[]>>()

beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv("DATABASE_PATH", ":memory:")
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-19T12:00:00Z"))
  campaignMaps.mockResolvedValue(maps)
  topRuns.mockResolvedValue([{ accountId: "wr", url: "replay", time: 50 }])
  vi.mocked(fetchDisplayName).mockResolvedValue("Driver")
  vi.mocked(connect).mockResolvedValue({
    campaignMaps,
    topRuns,
  } as unknown as Awaited<ReturnType<typeof connect>>)
  const image = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "red" },
  })
    .png()
    .toBuffer()
  vi.mocked(download).mockImplementation(async (url) =>
    url.startsWith("image")
      ? image
      : url.startsWith("map-file")
        ? mapFile()
        : file(record(10))
  )
  server = await import("@/lib/server/line")
  checkGuesses = server.checkGuesses
  db = (await import("@/lib/server/store")).getStore()
  db.saveLineOptions(maps)
  db.saveLine("2026-12-19", line(), thumbnails)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("replay line", () => {
  it("extracts relative rounded positions from a synthetic replay", () => {
    expect(server.replayLine(file(record(10)), 50)).toMatchObject({
      points: [
        [0, 0, 0, 10],
        [2, 2, -2, 10],
      ],
      surfaces: [["air", 2]],
    })
    expect(server.replayLine(file(record(10)), 5000)).toBeNull()
  })

  it("skips other cars that are only sampled every few seconds", () => {
    const replay = file(record(10, [3000, 50, 50]))
    expect(server.replayLine(replay, 3000)).toBeNull()
    expect(server.replayLine(replay, 50)?.points).toHaveLength(2)
  })

  it.each([10, 11])("joins a run recorded in pieces (v%i)", (version) => {
    // The second piece starts 50 ms after the first one ends
    const replay = file(record(version, [50, 50, 50], [0, 0, 100]))
    expect(server.replayLine(replay, 150)?.points).toHaveLength(4)
  })

  it("allows the recording to run on a little past the finish", () => {
    expect(server.replayLine(file(record(10)), -100)?.points).toHaveLength(2)
    expect(server.replayLine(file(record(10)), -500)).toBeNull()
  })
})
describe("guess validation", () => {
  it.each([
    [null, []],
    ["2026-02-30", []],
    ["bad date", []],
    ["2026-12-20", []],
    ["2026-12-18", []],
    ["2026-12-19", null],
    ["2026-12-19", "0"],
    ["2026-12-19", ["1", "2", "3", "4", "5", "6", "0"]],
    ["2026-12-19", ["1", "1"]],
    ["2026-12-19", ["unknown"]],
    ["2026-12-19", [1]],
    ["2026-12-19", ["0", "1"]],
  ])("rejects %j with guesses %j", (date, guesses) => {
    expect(checkGuesses({ date, guesses })).toBeNull()
  })

  it("accepts empty, ongoing, winning, and losing games", () => {
    for (const [guesses, status] of [
      [[], "playing"],
      [["1"], "playing"],
      [["1", "0"], "won"],
      [["1", "2", "3", "4", "5", "6"], "lost"],
    ] as const) {
      expect(
        checkGuesses({ date: "2026-12-19", guesses: [...guesses] })?.progress
          .status
      ).toBe(status)
    }
  })
})

describe("freeplay guesses", () => {
  it("looks up IDs and honours giving up only for freeplay", () => {
    const id = db.saveMapLine(line("1"), thumbnails)
    expect(checkGuesses({ id: "unknown", guesses: [] })).toBeNull()
    expect(checkGuesses({ id, guesses: [] })?.ref).toEqual({ id })
    expect(checkGuesses({ id, guesses: ["1"] })?.progress.status).toBe("won")
    expect(
      checkGuesses({ id, guesses: [], gaveUp: true })?.progress
    ).toMatchObject({
      status: "lost",
      answer: { uid: "1" },
      hints: { thumbnail: "clear" },
    })
    expect(
      checkGuesses({ date: "2026-12-19", guesses: [], gaveUp: true })?.progress
        .status
    ).toBe("playing")
  })
})

describe("freeplay rounds", () => {
  it("chooses an unseen map and reuses its saved download", async () => {
    const seen = ["2", "3", "4", "5", "6"]
    const first = await server.freeplayRound("seasonal", seen)
    expect(db.getLine({ id: first.id })?.answer.uid).toBe("1")
    expect(first.options).toHaveLength(7)
    expect(db.getLine({ id: first.id })?.answer.track).toEqual({
      blocks: [],
      strips: [],
    })
    expect(first.points).toEqual([
      [0, 0, 0, 10],
      [2, 2, -2, 10],
    ])
    expect(await server.freeplayRound("seasonal", seen)).toEqual(first)
    expect(topRuns).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledTimes(3)
  })

  it.each([false, true])(
    "saves the line when map loading fails (corrupt: %s)",
    async (corrupt) => {
      campaignMaps.mockResolvedValue([maps[1]])
      const original = vi.mocked(download).getMockImplementation()!
      vi.mocked(download).mockImplementation(async (url) => {
        if (url === maps[1].fileUrl) {
          if (corrupt) return Buffer.from("bad map")
          throw new Error("offline")
        }
        return original(url)
      })
      vi.spyOn(console, "error").mockImplementation(() => {})
      const { id } = await server.freeplayRound("seasonal", [])
      expect(download).toHaveBeenCalledWith(maps[1].fileUrl)
      expect(db.getLine({ id })?.points).toHaveLength(2)
      expect(db.getLine({ id })?.answer.track).toBeUndefined()
    }
  )

  it("excludes the daily even when every map has been seen", async () => {
    campaignMaps.mockResolvedValue(maps.slice(0, 2))
    const result = await server.freeplayRound(
      "seasonal",
      maps.map((m) => m.uid)
    )
    expect(db.getLine({ id: result.id })?.answer.uid).toBe("1")
  })

  it("shares one download between concurrent requests", async () => {
    campaignMaps.mockResolvedValue([maps[1]])
    const [a, b] = await Promise.all([
      server.freeplayRound("seasonal", []),
      server.freeplayRound("seasonal", []),
    ])
    expect(a).toEqual(b)
    expect(topRuns).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledTimes(3)
  })

  it("skips records with missing or unusable replay data", async () => {
    campaignMaps.mockResolvedValue(maps.slice(1, 4))
    topRuns
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ accountId: "wr", url: "replay", time: 5000 }])
    const result = await server.freeplayRound("seasonal", [])
    expect(db.getLine({ id: result.id })).not.toBeNull()
    expect(topRuns).toHaveBeenCalledTimes(3)
    expect(download).toHaveBeenCalledTimes(4)
  })

  it.each([[[]], [["1", "2"]]])(
    "falls back to saved lines without spoiling the daily: %j",
    async (seen) => {
      const dailyId = db.saveMapLine(line(), thumbnails)
      const id = db.saveMapLine(line("1"), thumbnails)
      vi.mocked(connect).mockRejectedValue(new Error("offline"))
      vi.spyOn(console, "error").mockImplementation(() => {})
      const result = await server.freeplayRound("seasonal", seen)
      expect(result.id).toBe(id)
      expect(result.id).not.toBe(dailyId)
    }
  )

  it("prefers unseen saved lines during an outage", async () => {
    db.saveMapLine(line("1"), thumbnails)
    const id = db.saveMapLine(line("2"), thumbnails)
    vi.mocked(connect).mockRejectedValue(new Error("offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect((await server.freeplayRound("seasonal", ["1"])).id).toBe(id)
  })

  it("fails when Nadeo fails and no eligible line is saved", async () => {
    vi.mocked(connect).mockRejectedValue(new Error("offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(server.freeplayRound("seasonal", [])).rejects.toThrow(
      "No freeplay lines available"
    )
  })

  it("uses the next best replay but keeps the record time", async () => {
    campaignMaps.mockResolvedValue([maps[1]])
    topRuns.mockResolvedValue([
      { accountId: "first", url: "broken", time: -500 },
      { accountId: "second", url: "replay", time: 50 },
    ])
    const { id } = await server.freeplayRound("seasonal", [])
    const saved = db.getLine({ id })
    expect(saved?.answer).toMatchObject({ record: -500, holder: "Driver" })
    expect(fetchDisplayName).toHaveBeenCalledWith("first")
    expect(saved?.points).toHaveLength(2)
    expect(saved?.answer.surfaces).toEqual([["air", 2]])
  })

  it("serves a line without the holder when the name lookup fails", async () => {
    vi.mocked(fetchDisplayName).mockRejectedValue(new Error("offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { id } = await server.freeplayRound("seasonal", ["1"])
    const answer = db.getLine({ id })!.answer
    expect(answer.record).toBe(50)
    expect(answer.holder).toBeUndefined()
  })

  it("keeps categories apart", async () => {
    const emc = { ...maps[2], uid: "e", name: "Epoh", campaign: "EMC S1 2021" }
    campaignMaps.mockResolvedValue([...maps, emc])
    const round = await server.freeplayRound("emc", ["e"])
    expect(round.options.map((m) => m.uid)).toEqual(["e"])
    expect(db.getLine({ id: round.id })?.answer.uid).toBe("e")
    const seasonal = await server.freeplayRound("seasonal", [])
    expect(seasonal.options).toHaveLength(7)
    expect((await server.todaysLine()).options).toHaveLength(7)
    expect(checkGuesses({ id: round.id, guesses: ["1"] })).toBeNull()
    expect(checkGuesses({ id: seasonal.id, guesses: ["e"] })).toBeNull()
  })

  it("only offers TMWC maps in a TMWC round", async () => {
    const tmwc = { ...maps[2], uid: "w", campaign: "TMWC 2021" }
    const tmgl = { ...maps[3], uid: "g", campaign: "TMGL Fall 2020" }
    const tmwt = { ...maps[4], uid: "t", campaign: "TMWT 2024" }
    campaignMaps.mockResolvedValue([...maps, tmwc, tmgl, tmwt])
    const round = await server.freeplayRound("tmwc", ["w"])
    expect(round.options.map((m) => m.uid)).toEqual(["w"])
    expect(db.getLine({ id: round.id })?.answer.uid).toBe("w")
    expect(checkGuesses({ id: round.id, guesses: ["1"] })).toBeNull()
    expect(checkGuesses({ id: round.id, guesses: ["g"] })).toBeNull()
    expect(checkGuesses({ id: round.id, guesses: ["t"] })).toBeNull()
  })

  it("only picks seasonal maps for the daily, even once all are used", async () => {
    const emc = maps.map((m) => ({
      ...m,
      uid: `e${m.uid}`,
      campaign: "EMC S1 2021",
    }))
    campaignMaps.mockResolvedValue([...emc, maps[0], maps[1]])
    for (let day = 20; day < 30; day++) {
      vi.setSystemTime(new Date(`2026-12-${day}T12:00:00Z`))
      const daily = await server.todaysLine()
      const answer = db.getLine({ date: daily.date })?.answer
      expect(answer?.campaign).toBe("Fall 2026")
      expect(daily.options.map((m) => m.uid)).toEqual(["0", "1"])
    }
  })

  it("builds a daily once and keeps it on later calls", async () => {
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"))
    campaignMaps.mockResolvedValue([maps[1]])
    const first = await server.todaysLine()
    expect(first).toMatchObject({ date: "2026-12-20", number: 2 })
    expect(db.getLine({ date: first.date })?.answer.uid).toBe("1")
    expect(await server.todaysLine()).toEqual(first)
    expect(topRuns).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledTimes(3)
  })
})

describe("account progress", () => {
  beforeEach(() => {
    db.savePlayer({ accountId: "p1", name: "Player" })
  })

  it("saves progress, accepts a guest game's guesses, and allows retries", () => {
    expect(server.accountProgress("p1", "2026-12-19")).toBeNull()
    const progress = server.playForAccount("p1", "2026-12-19", ["1", "2"])
    expect(progress).toMatchObject({
      status: "playing",
      results: [{ uid: "1" }, { uid: "2" }],
    })
    expect(db.getLineGame("p1", "2026-12-19")).toEqual(["1", "2"])
    expect(server.accountProgress("p1", "2026-12-19")).toEqual(progress)
    expect(server.playForAccount("p1", "2026-12-19", ["1", "2"])).toEqual(
      progress
    )
    expect(
      server.playForAccount("p1", "2026-12-19", ["1", "2", "0"])
    ).toMatchObject({ status: "won" })
    expect(server.accountProgress("p1", "2026-12-19")?.status).toBe("won")
  })

  it.each([["2", "1"], ["1"], []])(
    "rejects changed or dropped guesses: %j",
    (...guesses) => {
      server.playForAccount("p1", "2026-12-19", ["1", "2"])
      expect(server.playForAccount("p1", "2026-12-19", guesses)).toBe("stale")
      expect(db.getLineGame("p1", "2026-12-19")).toEqual(["1", "2"])
    }
  )

  it.each([["unknown"], ["0", "1"]])(
    "rejects invalid guesses without saving: %j",
    (...guesses) => {
      expect(server.playForAccount("p1", "2026-12-19", guesses)).toBe("invalid")
      expect(db.getLineGame("p1", "2026-12-19")).toBeNull()
    }
  )

  it("rejects starting yesterday but lets an existing game finish after midnight", () => {
    server.playForAccount("p1", "2026-12-19", ["1"])
    db.savePlayer({ accountId: "p2", name: "Other" })
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"))
    expect(server.playForAccount("p2", "2026-12-19", ["0"])).toBe("stale")
    expect(db.getLineGame("p2", "2026-12-19")).toBeNull()
    expect(server.playForAccount("p1", "2026-12-19", ["1", "0"])).toMatchObject(
      { status: "won" }
    )
    expect(db.getLineGame("p1", "2026-12-19")).toEqual(["1", "0"])
  })
})
