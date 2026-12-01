import type { ScoredMap } from "@/lib/scoring"

export interface Stats {
  runs: number
  best: number
  // badge id -> times earned
  badges: Record<string, number>
}

const KEY = "tmdle:stats:v1"
const EMPTY: Stats = { runs: 0, best: 0, badges: {} }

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
