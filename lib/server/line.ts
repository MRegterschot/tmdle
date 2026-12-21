import { randomInt } from "node:crypto"
import sharp from "sharp"

import { dailyDate, isValidDate } from "@/lib/daily"
import {
  MAX_GUESSES,
  categoryOf,
  judge,
  lineNumber,
  type LineCategory,
  type LinePoint,
  type LineProgress,
  type LinePuzzle,
  type LineRef,
  type LineRound,
  type SurfaceRun,
} from "@/lib/line"
import { readVehicles, type Sample } from "@/lib/server/gbx"
import { readMapBlocks } from "@/lib/server/map"
import { fetchDisplayName } from "@/lib/server/nadeo"
import {
  connect,
  download,
  type CampaignMap,
} from "@/lib/server/nadeo-services"
import { surfaceRuns } from "@/lib/server/surfaces"
import { getStore } from "@/lib/server/store"
import { buildTrack } from "@/lib/server/track"

// Maps to try before giving up, in case a record has no usable replay
const MAX_ATTEMPTS = 5
const RETRY_AFTER_MS = 60_000
// Nadeo logins last about an hour
const CATALOG_TTL_MS = 45 * 60_000
// New maps fetched at once; more would leave players waiting on the rate limit
const MAX_LOADING = 3

const round = (n: number) => Math.round(n * 10) / 10

// The record run as a line from its own start, so the map position isn't leaked.
export function replayLine(
  replay: Buffer,
  time: number
): { points: LinePoint[]; surfaces: SurfaceRun[]; run: Sample[] } | null {
  const end = (samples: Sample[]) => samples.at(-1)!.time
  // Replays can also hold other cars, sampled only every few seconds
  const pieces = readVehicles(replay)
    .filter(
      (samples) =>
        samples.length === 1 ||
        (samples.length > 1 &&
          (end(samples) - samples[0].time) / (samples.length - 1) <= 100)
    )
    .sort((a, b) => a[0].time - b[0].time)
  // A run is recorded in pieces when the car changes, so pieces that follow on are joined
  const runs: Sample[][] = []
  for (const piece of pieces) {
    const gap = (run: Sample[]) => piece[0].time - end(run)
    const before = runs.find((run) => gap(run) > 0 && gap(run) <= 100)
    if (before) before.push(...piece)
    else runs.push([...piece])
  }
  const run = runs
    // Recording can go on a little past the finish
    .filter((run) => end(run) >= time - 100 && end(run) <= time + 500)
    .sort((a, b) => Math.abs(end(a) - time) - Math.abs(end(b) - time))[0]
  if (!run) return null
  const [start] = run
  const points = run.map((s): LinePoint => [
    round(s.x - start.x),
    round(s.y - start.y),
    round(s.z - start.z),
    Math.round(s.speed),
  ])
  return { points, surfaces: surfaceRuns(run), run }
}

async function fetchCatalog() {
  const nadeo = await connect()
  const maps = await nadeo.campaignMaps()
  if (!maps.length) throw new Error("Nadeo returned no campaign maps")
  getStore().saveLineOptions(
    maps.map(({ uid, name, campaign }) => ({ uid, name, campaign }))
  )
  return { nadeo, maps, expires: Date.now() + CATALOG_TTL_MS }
}

let catalog: ReturnType<typeof fetchCatalog> | undefined

// The Nadeo connection and campaign maps, shared until the login gets old.
async function getCatalog() {
  const current = catalog
  if (current && (await current).expires > Date.now()) return current
  // Another request may have refreshed it while this one was waiting
  if (catalog === current) {
    const next = (catalog = fetchCatalog())
    // A failure is kept for a while, so visitors don't hammer Nadeo with retries
    next.catch(() =>
      setTimeout(() => {
        if (catalog === next) catalog = undefined
      }, RETRY_AFTER_MS).unref()
    )
  }
  return catalog!
}

const loading = new Map<string, Promise<string | null>>()

// The round ID of a map's line, fetched from Nadeo the first time. Null if the
// map has no usable replay.
function mapLineId(map: CampaignMap): Promise<string | null> {
  const store = getStore()
  const load = async () => {
    const saved = store.getMapLineId(map.uid)
    if (saved) return saved
    const { nadeo } = await getCatalog()
    const runs = await nadeo.topRuns(map)
    let line: ReturnType<typeof replayLine> = null
    for (const run of runs) {
      line = replayLine(await download(run.url), run.time)
      if (line) break
    }
    if (!line) return null

    // A line without the holder's name still beats no line
    const holder = await fetchDisplayName(runs[0].accountId).catch((error) => {
      console.error("No name for the record holder:", error)
      return undefined
    })
    const { run } = line
    const track = await download(map.fileUrl)
      .then((file) => buildTrack(readMapBlocks(file), run))
      .catch((error) => {
        console.error("No blocks for the map:", error)
        return undefined
      })
    const image = sharp(await download(map.thumbnailUrl)).resize({ width: 640 })
    const { uid, name, campaign } = map
    return store.saveMapLine(
      {
        answer: {
          uid,
          name,
          campaign,
          record: runs[0].time,
          holder,
          surfaces: line.surfaces,
          track,
        },
        points: line.points,
      },
      {
        clear: new Uint8Array(
          await image.clone().jpeg({ quality: 80 }).toBuffer()
        ),
        blurred: new Uint8Array(await image.clone().blur(18).jpeg().toBuffer()),
      }
    )
  }
  let job = loading.get(map.uid)
  if (!job) {
    job = load().finally(() => loading.delete(map.uid))
    loading.set(map.uid, job)
  }
  return job
}

const draw = <T>(pool: T[]) => pool.splice(randomInt(pool.length), 1)[0]

async function build(date: string) {
  const store = getStore()
  const { maps } = await getCatalog()
  const used = store.usedLineMaps()
  const seasonal = maps.filter((m) => categoryOf(m) === "seasonal")
  const fresh = seasonal.filter((m) => !used.has(m.uid))
  // Random and stored rather than seeded: the code is public, so a seed could be replayed
  const pool = fresh.length ? fresh : seasonal

  for (let i = 0; i < MAX_ATTEMPTS && pool.length; i++) {
    const id = await mapLineId(draw(pool))
    if (!id) continue
    store.saveLine(
      date,
      store.getLine({ id })!,
      store.getLineThumbnails({ id })!
    )
    return
  }
  throw new Error("No usable world record replay found")
}

const building = new Map<string, Promise<void>>()

// Today's puzzle; the first visitor of the day triggers the build.
export async function todaysLine(): Promise<LinePuzzle> {
  const date = dailyDate()
  const store = getStore()
  let line = store.getLine({ date })
  if (!line) {
    let job = building.get(date)
    if (!job) {
      job = build(date)
      building.set(date, job)
      // A failure is kept for a while, so visitors don't hammer Nadeo with retries
      job.then(
        () => building.delete(date),
        () => setTimeout(() => building.delete(date), RETRY_AFTER_MS).unref()
      )
    }
    await job
    line = store.getLine({ date })
  }
  if (!line) throw new Error("Today's line is missing")
  return {
    date,
    number: lineNumber(date),
    points: line.points,
    options: optionsFor("seasonal"),
  }
}

const optionsFor = (category: LineCategory) =>
  getStore()
    .lineOptions()
    .filter((m) => categoryOf(m) === category)

function roundFor(id: string, category: LineCategory): LineRound {
  return {
    id,
    points: getStore().getLine({ id })!.points,
    options: optionsFor(category),
  }
}

// A random map of the category that the player hasn't seen. Uses lines we already have when
// Nadeo is busy or down.
export async function freeplayRound(
  category: LineCategory,
  seen: string[]
): Promise<LineRound> {
  const store = getStore()
  // Today's daily would be spoiled by showing up here with its answer
  const daily = store.getLine({ date: dailyDate() })?.answer.uid
  const skip = new Set(daily ? [...seen, daily] : seen)
  const savedRound = (uids: string[]) =>
    uids.length ? roundFor(store.getMapLineId(draw(uids))!, category) : null
  const saved = () => {
    const uids = new Set(store.savedMapLines())
    return optionsFor(category)
      .map((m) => m.uid)
      .filter((uid) => uids.has(uid) && uid !== daily)
  }
  const unseenSaved = () => saved().filter((uid) => !skip.has(uid))

  try {
    const { maps } = await getCatalog()
    const allowed = maps.filter(
      (m) => categoryOf(m) === category && m.uid !== daily
    )
    const fresh = allowed.filter((m) => !skip.has(m.uid))
    const pool = fresh.length ? fresh : allowed

    for (let i = 0; i < MAX_ATTEMPTS && pool.length; i++) {
      const map = draw(pool)
      if (loading.size >= MAX_LOADING && !store.getMapLineId(map.uid)) {
        const round = savedRound(unseenSaved())
        if (round) return round
      }
      const id = await mapLineId(map)
      if (id) return roundFor(id, category)
    }
  } catch (error) {
    console.error("Freeplay is using saved lines only:", error)
  }
  const round = savedRound(unseenSaved()) ?? savedRound(saved())
  if (!round) throw new Error("No freeplay lines available")
  return round
}

function parseRef(date: unknown, id: unknown): LineRef | null {
  if (typeof id === "string") return { id }
  const valid =
    typeof date === "string" && isValidDate(date) && date <= dailyDate()
  return valid ? { date } : null
}

// Null when the line or the guesses aren't valid.
export function checkGuesses(body: {
  date?: unknown
  id?: unknown
  guesses?: unknown
  gaveUp?: unknown
}): { ref: LineRef; progress: LineProgress } | null {
  const { guesses } = body
  const ref = parseRef(body.date, body.id)
  if (!ref || !Array.isArray(guesses) || guesses.length > MAX_GUESSES)
    return null
  const store = getStore()
  const line = store.getLine(ref)
  if (!line) return null

  const options = new Map(
    optionsFor(categoryOf(line.answer)).map((m) => [m.uid, m])
  )
  const valid =
    guesses.every((uid) => options.has(uid)) &&
    new Set(guesses).size === guesses.length &&
    !guesses.slice(0, -1).includes(line.answer.uid)
  if (!valid) return null
  // Saved lines can hold an outdated name or campaign
  const answer = { ...line.answer, ...options.get(line.answer.uid) }
  // Only freeplay has a give up button
  const gaveUp = "id" in ref && body.gaveUp === true
  return { ref, progress: judge(guesses, answer, options, gaveUp) }
}

// An account's game of a daily, null before the first guess.
export function accountProgress(accountId: string, date: string) {
  const guesses = getStore().getLineGame(accountId, date)
  return guesses && (checkGuesses({ date, guesses })?.progress ?? null)
}

// Judges and saves an account's daily guesses. They can only add to the saved ones, so a
// guess can't be taken back. "stale" when they don't, or when the daily is over.
export function playForAccount(
  accountId: string,
  date: unknown,
  guesses: unknown
): LineProgress | "invalid" | "stale" {
  const checked = checkGuesses({ date, guesses })
  if (!checked || !("date" in checked.ref)) return "invalid"
  const store = getStore()
  const day = checked.ref.date
  const saved = store.getLineGame(accountId, day)
  const { progress } = checked
  const uids = progress.results.map((r) => r.uid)
  // A game started in time may be finished after midnight
  if (!saved && day !== dailyDate()) return "stale"
  if (saved?.some((uid, i) => uid !== uids[i])) return "stale"
  if (uids.length > (saved?.length ?? 0))
    store.saveLineGame(accountId, day, uids, progress.status)
  return progress
}
