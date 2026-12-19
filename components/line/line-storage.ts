import { MAX_GUESSES, type LineProgress } from "@/lib/line"

export interface SavedLine {
  guesses: string[]
  status: LineProgress["status"]
}

type LineStorage = Record<string, SavedLine>
const KEY = "tmdle:line:v1"
const EMPTY: LineStorage = {}
let cache: LineStorage | null = null

function load(): LineStorage {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}")
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return EMPTY
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, value]) =>
          value &&
          Array.isArray(value.guesses) &&
          value.guesses.length <= MAX_GUESSES &&
          value.guesses.every((uid: unknown) => typeof uid === "string") &&
          ["playing", "won", "lost"].includes(value.status)
      )
    )
  } catch {
    return EMPTY
  }
}

export const savedLines = () => (cache ??= load())

export function saveLine(date: string, value: SavedLine) {
  store({ ...savedLines(), [date]: value })
}

export function removeLine(date: string) {
  const rest = { ...savedLines() }
  delete rest[date]
  store(rest)
}

function store(lines: LineStorage) {
  cache = lines
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // Keep this session playable when browser storage is unavailable.
  }
}
