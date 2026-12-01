import type { ScoredMap } from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"

export interface Stats {
  runs: number
  best: number
  // badge id -> times earned
  badges: Record<string, number>
  // UTC date -> result of that day's daily roll
  daily: Record<string, DailyResult>
}

export interface DailyResult {
  total: number
  // The player's own map for that day, so revisits show the same result
  map: TmxMap
}

// v2: points were scaled x10, so v1 bests are not comparable.
const KEY = "tmdle:stats:v2"
const EMPTY: Stats = { runs: 0, best: 0, badges: {}, daily: {} }

let cache: Stats | null = null
const listeners = new Set<() => void>()

function loadStats(): Stats {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const stats: Stats = { ...EMPTY, ...JSON.parse(raw) }
    // Drop entries from the old multi-roll daily format
    stats.daily = Object.fromEntries(
      Object.entries(stats.daily).filter(
        ([, d]) => typeof d?.total === "number"
      )
    )
    return stats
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

// Consecutive played dailies ending today, or yesterday if today isn't done yet.
export function dailyStreak(stats: Stats, today: string) {
  const day = new Date(today + "T00:00:00Z")
  if (!stats.daily[today]) day.setUTCDate(day.getUTCDate() - 1)
  let streak = 0
  while (stats.daily[day.toISOString().slice(0, 10)]) {
    streak++
    day.setUTCDate(day.getUTCDate() - 1)
  }
  return streak
}
