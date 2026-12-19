import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/server/gbx", () => ({ readVehicles: vi.fn() }))

import { readVehicles } from "@/lib/server/gbx"

let checkGuesses: typeof import("@/lib/server/line").checkGuesses
let replayLine: typeof import("@/lib/server/line").replayLine

beforeAll(async () => {
  vi.stubEnv("DATABASE_PATH", ":memory:")
  const lineModule = await import("@/lib/server/line")
  checkGuesses = lineModule.checkGuesses
  replayLine = lineModule.replayLine
  const { getStore } = await import("@/lib/server/store")
  const options = Array.from({ length: 7 }, (_, i) => ({
    uid: String(i),
    name: `Map ${i}`,
    campaign: "Fall 2026",
  }))
  getStore().saveLine(
    "2026-12-19",
    { answer: { ...options[0], record: 1000 }, points: [[0, 0, 0, 10]] },
    { clear: Buffer.from("clear"), blurred: Buffer.from("blur") },
    options
  )
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-19T12:00:00Z"))
})

afterAll(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe("replay line", () => {
  it("selects the run ending near the record and rounds relative coordinates", () => {
    vi.mocked(readVehicles).mockReturnValue([
      [{ time: 2000, x: 999, y: 999, z: 999, speed: 0 }],
      [
        { time: 0, x: 100, y: 200, z: -30, speed: 10.6 },
        { time: 1099, x: 101.24, y: 198.76, z: -27.82, speed: 99.4 },
      ],
    ])
    expect(replayLine(Buffer.alloc(0), 1000)).toEqual([
      [0, 0, 0, 11],
      [1.2, -1.2, 2.2, 99],
    ])
    expect(replayLine(Buffer.alloc(0), 5000)).toBeNull()
    vi.mocked(readVehicles).mockReturnValue([[]])
    expect(replayLine(Buffer.alloc(0), 1000)).toBeNull()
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
    expect(checkGuesses(date, guesses)).toBeNull()
  })

  it("accepts empty, ongoing, winning, and losing games", () => {
    for (const [guesses, status] of [
      [[], "playing"],
      [["1"], "playing"],
      [["1", "0"], "won"],
      [["1", "2", "3", "4", "5", "6"], "lost"],
    ] as const) {
      expect(checkGuesses("2026-12-19", [...guesses])?.progress.status).toBe(
        status
      )
    }
  })
})
