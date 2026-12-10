// Deterministic daily map selection: same date -> same candidate map IDs for everyone.

export const DAILY_EPOCH = "2026-12-01"
// Other existing maps from the draw, shown spinning by in the roll animation.
export const DAILY_DECOYS = 14
export const DAILY_CANDIDATES = 40

// Highest TMX map ID known on the epoch, and a conservative upload rate (real rate is ~200/day).
const EPOCH_MAX_ID = 373_000
const IDS_PER_DAY = 150

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

// The daily resets at midnight Central European Time; the zone handles CET/CEST.
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Amsterdam",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

// YYYY-MM-DD of the daily that is live at the given moment.
export function dailyDate(d = new Date()) {
  const parts = Object.fromEntries(
    dateFormat.formatToParts(d).map((p) => [p.type, p.value])
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function msUntilNextDaily(now = new Date()) {
  const nextUtcMidnight = Date.parse(dailyDate(now) + "T00:00:00Z") + DAY_MS
  // Local midnight is 2 hours before UTC midnight in summer, 1 hour in winter
  const summer = nextUtcMidnight - 2 * HOUR_MS
  const isSummer = dailyDate(new Date(summer)) !== dailyDate(now)
  return (isSummer ? summer : nextUtcMidnight - HOUR_MS) - now.getTime()
}

export function isValidDate(date: string) {
  return DATE_RE.test(date) && !Number.isNaN(Date.parse(date + "T00:00:00Z"))
}

const daysSinceEpoch = (date: string) =>
  Math.round(
    (Date.parse(date + "T00:00:00Z") - Date.parse(DAILY_EPOCH + "T00:00:00Z")) /
      DAY_MS
  )

export const dailyNumber = (date: string) => daysSinceEpoch(date) + 1

export const maxIdFor = (date: string) =>
  EPOCH_MAX_ID + Math.max(0, daysSinceEpoch(date)) * IDS_PER_DAY

// FNV-1a string hash, used as the PRNG seed.
function hash(input: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// mulberry32: small, fast, deterministic PRNG returning [0, 1).
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

// Unique candidate IDs in draw order; deleted or private ones are skipped by the caller.
export function candidateIds(date: string, count = DAILY_CANDIDATES) {
  const rand = mulberry32(hash(`tmdle:${date}`))
  const max = maxIdFor(date)
  const ids: number[] = []
  while (ids.length < count) {
    const id = 1 + Math.floor(rand() * max)
    if (!ids.includes(id)) ids.push(id)
  }
  return ids
}
