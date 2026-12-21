import { LINE_CATEGORIES, isLineCategory, type LineCategory } from "@/lib/line"

export interface FreeStats {
  // UIDs of finished maps, so they don't come round again too soon
  seen: string[]
  played: number
  won: number
}

interface FreeSave {
  category: LineCategory
  stats: Record<LineCategory, FreeStats>
}

const KEY = "tmdle:line:free:v1"
const NONE: FreeStats = { seen: [], played: 0, won: 0 }
const EMPTY: FreeSave = {
  category: "seasonal",
  stats: Object.fromEntries(LINE_CATEGORIES.map((c) => [c, NONE])) as Record<
    LineCategory,
    FreeStats
  >,
}

let cache: FreeSave | null = null
const listeners = new Set<() => void>()

function parseStats(value: Partial<FreeStats> | undefined): FreeStats {
  const { seen, played, won } = value ?? {}
  const valid =
    Array.isArray(seen) &&
    seen.every((uid) => typeof uid === "string") &&
    Number.isSafeInteger(played) &&
    Number.isSafeInteger(won) &&
    won! >= 0 &&
    won! <= played!
  return valid ? { seen, played: played!, won: won! } : NONE
}

function load(): FreeSave {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "null")
    return {
      category: isLineCategory(value?.category) ? value.category : "seasonal",
      stats: Object.fromEntries(
        LINE_CATEGORIES.map((c) => [c, parseStats(value?.stats?.[c])])
      ) as Record<LineCategory, FreeStats>,
    }
  } catch {
    return EMPTY
  }
}

// useSyncExternalStore adapters
export const freeStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot: () => (cache ??= load()),
  getServerSnapshot: () => EMPTY,
}

function save(next: FreeSave) {
  cache = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage restrictions must not stop play
  }
  listeners.forEach((listener) => listener())
}

export const saveCategory = (category: LineCategory) =>
  save({ ...freeStore.getSnapshot(), category })

export function saveStats(category: LineCategory, stats: FreeStats) {
  const current = freeStore.getSnapshot()
  save({ ...current, stats: { ...current.stats, [category]: stats } })
}
