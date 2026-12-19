import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/server/session", () => ({ currentPlayer: vi.fn() }))
import { currentPlayer } from "@/lib/server/session"

let POST: typeof import("./route").POST
let db: ReturnType<typeof import("@/lib/server/store").getStore>
const date = "2026-12-19"
const request = (body: unknown) =>
  new Request("http://localhost/api/line/guess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
const signIn = () =>
  vi
    .mocked(currentPlayer)
    .mockResolvedValue({ accountId: "p1", name: "Player" })

beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv("DATABASE_PATH", ":memory:")
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(`${date}T12:00:00Z`))
  vi.mocked(currentPlayer).mockResolvedValue(null)
  db = (await import("@/lib/server/store")).getStore()
  db.savePlayer({ accountId: "p1", name: "Player" })
  db.saveLineOptions([
    { uid: "0", name: "Answer", campaign: "Fall 2026" },
    { uid: "1", name: "Miss", campaign: "Fall 2026" },
    { uid: "2", name: "Other", campaign: "Fall 2026" },
  ])
  db.saveLine(
    date,
    {
      answer: { uid: "0", name: "Answer", campaign: "Fall 2026", record: 50 },
      points: [[0, 0, 0, 10]],
    },
    { clear: Buffer.from("clear"), blurred: Buffer.from("blur") }
  )
  POST = (await import("./route")).POST
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("POST /api/line/guess", () => {
  it("returns guest progress without saving", async () => {
    const response = await POST(request({ date, guesses: ["1"] }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      status: "playing",
      results: [{ uid: "1" }],
    })
    expect(db.getLineGame("p1", date)).toBeNull()
    expect(db.getLineLeaderboard("today", date, null).players).toBe(0)
  })

  it("saves a signed-in player's daily", async () => {
    signIn()
    const response = await POST(
      request({ date, guesses: ["1", "0"], ranked: true })
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ status: "won" })
    expect(db.getLineGame("p1", date)).toEqual(["1", "0"])
  })

  it("never saves freeplay for a signed-in player", async () => {
    signIn()
    const id = db.saveMapLine(
      db.getLine({ date })!,
      db.getLineThumbnails({ date })!
    )
    const response = await POST(request({ id, date, guesses: ["0"] }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ status: "won" })
    expect(db.getLineGame("p1", date)).toBeNull()
    expect(db.getLineGame("p1", id)).toBeNull()
    expect(currentPlayer).not.toHaveBeenCalled()
  })

  it("requires a session when ranked is requested", async () => {
    expect(
      (await POST(request({ date, guesses: ["0"], ranked: true }))).status
    ).toBe(401)
    expect(db.getLineGame("p1", date)).toBeNull()
  })

  it("returns 409 for conflicting saved guesses", async () => {
    signIn()
    db.saveLineGame("p1", date, ["1"], "playing")
    expect((await POST(request({ date, guesses: ["2"] }))).status).toBe(409)
    expect(db.getLineGame("p1", date)).toEqual(["1"])
  })

  it.each([false, true])(
    "returns 400 for invalid guesses (signed in: %s)",
    async (signedIn) => {
      if (signedIn) signIn()
      expect((await POST(request({ date, guesses: ["unknown"] }))).status).toBe(
        400
      )
      expect(db.getLineGame("p1", date)).toBeNull()
    }
  )

  it("returns 400 for a body that isn't JSON", async () => {
    const response = await POST(
      new Request("http://localhost/api/line/guess", {
        method: "POST",
        body: "{",
      })
    )
    expect(response.status).toBe(400)
  })
})
