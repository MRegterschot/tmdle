import { randomInt } from "node:crypto"
import sharp from "sharp"

import { dailyDate, isValidDate } from "@/lib/daily"
import {
  MAX_GUESSES,
  judge,
  lineNumber,
  type LinePoint,
  type LineProgress,
  type LinePuzzle,
} from "@/lib/line"
import { readVehicles } from "@/lib/server/gbx"
import { connect, download } from "@/lib/server/nadeo-services"
import { getStore, type StoredLine } from "@/lib/server/store"

// Maps to try before giving up, in case a record has no usable replay
const MAX_ATTEMPTS = 5
const RETRY_AFTER_MS = 60_000

const round = (n: number) => Math.round(n * 10) / 10

// The record run as a line from its own start, so the map position isn't leaked.
export function replayLine(replay: Buffer, time: number): LinePoint[] | null {
  const run = readVehicles(replay).find(
    (samples) => Math.abs((samples.at(-1)?.time ?? Infinity) - time) <= 100
  )
  if (!run) return null
  const [start] = run
  return run.map((s) => [
    round(s.x - start.x),
    round(s.y - start.y),
    round(s.z - start.z),
    Math.round(s.speed),
  ])
}

async function build(date: string) {
  const store = getStore()
  const nadeo = await connect()
  const maps = await nadeo.campaignMaps()
  const used = store.usedLineMaps()
  const fresh = maps.filter((m) => !used.has(m.uid))
  // Random and stored rather than seeded: the code is public, so a seed could be replayed
  const pool = fresh.length ? fresh : [...maps]

  for (let i = 0; i < MAX_ATTEMPTS && pool.length; i++) {
    const [map] = pool.splice(randomInt(pool.length), 1)
    const record = await nadeo.worldRecord(map)
    const points = record && replayLine(record.replay, record.time)
    if (!record || !points) continue

    const image = sharp(await download(map.thumbnailUrl)).resize({ width: 640 })
    const clear = await image.clone().jpeg({ quality: 80 }).toBuffer()
    const blurred = await image.clone().blur(18).jpeg().toBuffer()
    store.saveLine(
      date,
      {
        answer: {
          uid: map.uid,
          name: map.name,
          campaign: map.campaign,
          record: record.time,
        },
        points,
      },
      { clear, blurred },
      maps.map(({ uid, name, campaign }) => ({ uid, name, campaign }))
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
  let line = store.getLine(date)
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
    line = store.getLine(date)
  }
  if (!line) throw new Error("Today's line is missing")
  return {
    date,
    number: lineNumber(date),
    points: line.points,
    options: store.lineOptions(),
  }
}

// Null when the date or the guesses aren't valid.
export function checkGuesses(
  date: unknown,
  guesses: unknown
): { line: StoredLine; progress: LineProgress } | null {
  if (typeof date !== "string" || !isValidDate(date) || date > dailyDate())
    return null
  if (!Array.isArray(guesses) || guesses.length > MAX_GUESSES) return null
  const store = getStore()
  const line = store.getLine(date)
  if (!line) return null

  const options = new Map(store.lineOptions().map((m) => [m.uid, m]))
  const valid =
    guesses.every((uid) => options.has(uid)) &&
    new Set(guesses).size === guesses.length &&
    !guesses.slice(0, -1).includes(line.answer.uid)
  return valid ? { line, progress: judge(guesses, line.answer, options) } : null
}
