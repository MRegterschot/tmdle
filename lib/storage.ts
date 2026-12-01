import type { ScoredMap } from "@/lib/scoring"

export interface Stats {
  runs: number
  best: number
  // badge id -> times earned
  badges: Record<string, number>
  // UTC date -> progress of that day's daily run
  daily: Record<string, DailyProgress>
}

export interface DailyProgress {
  // Index into the daily map list for each roll slot
  slots: number[]
  restarts: number
  finished: boolean
}

export const NEW_DAILY: DailyProgress = {
  slots: [],
  restarts: 1,
  finished: false,
}

// v2: points were scaled x10, so v1 bests are not comparable.
const KEY = "tmdle:stats:v2"
const EMPTY: Stats = { runs: 0, best: 0, badges: {}, daily: {} }

let cache: Stats | null = null
const listeners = new Set<() => void>()

function loadStats(): Stats {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY
  } catch {
    return EMPTY
  }
}

// useSyncExternalStore adapters: localStorage on the client, empty stats on the server.
export const statsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => (cache ??= loadStats()),
  getServerSnapshot: () => EMPTY,
}

export function saveStats(stats: Stats) {
  cache = stats
  window.localStorage.setItem(KEY, JSON.stringify(stats))
  listeners.forEach((l) => l())
}

// Adds a roll's badges to the collection and returns the ids seen for the first time.
export function collectBadges(stats: Stats, score: ScoredMap) {
  const badges = { ...stats.badges }
  const fresh: string[] = []
  for (const b of score.badges) {
    if (!badges[b.id]) fresh.push(b.id)
    badges[b.id] = (badges[b.id] ?? 0) + 1
  }
  return { stats: { ...stats, badges }, fresh }
}

export function finishRun(stats: Stats, total: number): Stats {
  return { ...stats, runs: stats.runs + 1, best: Math.max(stats.best, total) }
}

// Next unused map index: every roll and every restart consumes one map.
export const nextDailyIndex = (p: DailyProgress) =>
  p.slots.length + (NEW_DAILY.restarts - p.restarts)

// Consecutive finished dailies ending today, or yesterday if today isn't done yet.
export function dailyStreak(stats: Stats, today: string) {
  const day = new Date(today + "T00:00:00Z")
  if (!stats.daily[today]?.finished) day.setUTCDate(day.getUTCDate() - 1)
  let streak = 0
  while (stats.daily[day.toISOString().slice(0, 10)]?.finished) {
    streak++
    day.setUTCDate(day.getUTCDate() - 1)
  }
  return streak
}
