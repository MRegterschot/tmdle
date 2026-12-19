import { SITE_URL } from "@/lib/site"

// "Guess the line": one shared campaign map per day, shown only as a driven line.

export const LINE_EPOCH = "2026-12-19"
export const MAX_GUESSES = 6

// Metres from the start (Y is up, right-handed), then speed in km/h. 50 ms apart.
export type LinePoint = [x: number, y: number, z: number, speed: number]

export interface MapOption {
  uid: string
  name: string
  // Season and year, e.g. "Fall 2026"
  campaign: string
}

export interface LinePuzzle {
  date: string
  number: number
  points: LinePoint[]
  options: MapOption[]
}

// Each wrong guess unlocks the next hint, in this order.
export interface LineHints {
  // World record in milliseconds
  record?: number
  season?: string
  year?: string
  thumbnail?: "blurred" | "clear"
}

export interface GuessResult {
  uid: string
  correct: boolean
  sameCampaign: boolean
}

export interface LineProgress {
  results: GuessResult[]
  hints: LineHints
  status: "playing" | "won" | "lost"
  // Only sent once the game is over
  answer: MapOption | null
}

export const lineNumber = (date: string) =>
  Math.round((Date.parse(date) - Date.parse(LINE_EPOCH)) / 86_400_000) + 1

export const lineThumbnailUrl = (date: string, guesses: string[]) =>
  `/api/line/thumbnail?${new URLSearchParams({ date, guesses: guesses.join() })}`

// Judges a whole game at once, so the server keeps no per-player state.
export function judge(
  guesses: string[],
  answer: MapOption & { record: number },
  options: Map<string, MapOption>
): LineProgress {
  const results = guesses.map((uid) => ({
    uid,
    correct: uid === answer.uid,
    sameCampaign: options.get(uid)?.campaign === answer.campaign,
  }))
  const won = results.some((r) => r.correct)
  const over = won || results.length >= MAX_GUESSES
  const misses = over ? MAX_GUESSES : results.length
  const [season, year] = answer.campaign.split(" ")
  return {
    results,
    hints: {
      ...(misses >= 1 && { record: answer.record }),
      ...(misses >= 2 && { season }),
      ...(misses >= 3 && { year }),
      ...(misses >= 4 && { thumbnail: misses >= 5 ? "clear" : "blurred" }),
    },
    status: won ? "won" : over ? "lost" : "playing",
    answer: over
      ? { uid: answer.uid, name: answer.name, campaign: answer.campaign }
      : null,
  }
}

const square = (r: GuessResult) =>
  r.correct ? "🟩" : r.sameCampaign ? "🟨" : "🟥"

export function lineShareText(number: number, progress: LineProgress) {
  const score = progress.status === "won" ? progress.results.length : "X"
  return [
    `TMdle Line #${number} · ${score}/${MAX_GUESSES}`,
    progress.results.map(square).join(""),
    `${SITE_URL}/line`,
  ].join("\n")
}
