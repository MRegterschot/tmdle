import type { Track } from "@/lib/blocks"
import { SITE_URL } from "@/lib/site"

// "Guess the line": one shared campaign map per day, shown only as a driven line.

export const LINE_EPOCH = "2026-12-19"
export const MAX_GUESSES = 6

// Metres from the start (Y is up, right-handed), then speed in km/h. 50 ms apart.
export type LinePoint = [x: number, y: number, z: number, speed: number]

export type LineCategory = "seasonal" | "emc"

export interface MapOption {
  uid: string
  name: string
  // "Fall 2026", "EMC S1 2021", or "EMC S1 2021 + S7" for a map reused later
  campaign: string
}

export type Surface =
  | "asphalt"
  | "bump"
  | "dirt"
  | "grass"
  | "ice"
  | "plastic"
  | "wood"
  | "metal"
  | "sand"
  | "snow"
  | "other"
  | "air"

// A surface and for how many consecutive points of the line it lasts
export type SurfaceRun = [surface: Surface, points: number]

export interface LineAnswer extends MapOption {
  // World record in milliseconds
  record: number
  // Who drove it; missing if the name couldn't be looked up
  holder?: string
  // Missing on lines saved before surfaces were read
  surfaces?: SurfaceRun[]
  // Missing when the map file couldn't be read
  track?: Track
}

export const categoryOf = (map: MapOption): LineCategory =>
  map.campaign.startsWith("EMC ") ? "emc" : "seasonal"

// A reused map counts as its original season
const originalCampaign = (map?: MapOption) => map?.campaign.split(" + ")[0]

// Campaign as shown in the search list, where EMC seasons go without their year
export const searchLabel = (map: MapOption) =>
  map.campaign.replace(/^(EMC S\d+) \d{4}/, "$1")

// What each miss unlocks, in order. A season gives away its year for EMC maps,
// so there the year comes first.
function hintSteps(map: LineAnswer): LineHints[] {
  const record = { record: map.record, holder: map.holder }
  const surfaces = { surfaces: map.surfaces }
  const { track } = map
  if (categoryOf(map) === "seasonal") {
    const [season, year] = map.campaign.split(" ")
    return [
      record,
      surfaces,
      { season },
      { year, track, thumbnail: "blurred" },
      { thumbnail: "clear" },
    ]
  }
  const [original, reused] = map.campaign.split(" + S")
  const [, code, year] = original.split(" ")
  const season = code.slice(1)
  return [
    record,
    surfaces,
    { year },
    {
      season: reused ? `${season} (reused in ${reused})` : season,
      track,
      thumbnail: "blurred",
    },
    { thumbnail: "clear" },
  ]
}

export interface LinePuzzle {
  date: string
  number: number
  points: LinePoint[]
  options: MapOption[]
}

// Response of GET /api/line
export interface LineDaily extends LinePuzzle {
  // Signed in, so guesses are saved to the account and count for the leaderboard
  ranked: boolean
  // The account's game so far
  progress: LineProgress | null
}

export interface LineLeaderboardEntry {
  rank: number
  name: string
  // 6 for a win on the first guess down to 1 on the sixth, 0 for a loss; summed on "all"
  points: number
  // Guesses of a win, null for a loss. Only meaningful on "today".
  guesses: number | null
  // Finished games and how many of those were won
  days: number
  wins: number
  isMe: boolean
}

// Response of GET /api/line/leaderboard?board=today|all
export interface LineLeaderboard {
  entries: LineLeaderboardEntry[]
  // The signed-in player's own row, also when it's outside the top entries
  me: LineLeaderboardEntry | null
  players: number
}

// A freeplay round. The ID says nothing about which map it is.
export interface LineRound {
  id: string
  points: LinePoint[]
  options: MapOption[]
}

// Which line is being guessed: a daily by its date, or a freeplay round
export type LineRef = { date: string } | { id: string }

// Each wrong guess unlocks the next hint; hintSteps has the order.
export interface LineHints {
  // World record in milliseconds
  record?: number
  holder?: string
  surfaces?: SurfaceRun[]
  // The road under the line
  track?: Track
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

export const lineThumbnailUrl = (
  ref: LineRef,
  guesses: string[],
  gaveUp = false
) =>
  `/api/line/thumbnail?${new URLSearchParams({
    ...ref,
    guesses: guesses.join(),
    ...(gaveUp && { gaveUp: "1" }),
  })}`

// Judges a whole game at once, so the server keeps no per-player state.
export function judge(
  guesses: string[],
  answer: LineAnswer,
  options: Map<string, MapOption>,
  gaveUp = false
): LineProgress {
  const results = guesses.map((uid) => ({
    uid,
    correct: uid === answer.uid,
    sameCampaign:
      originalCampaign(options.get(uid)) === originalCampaign(answer),
  }))
  const won = results.some((r) => r.correct)
  const over = won || gaveUp || results.length >= MAX_GUESSES
  const misses = over ? MAX_GUESSES : results.length
  return {
    results,
    hints: Object.assign({}, ...hintSteps(answer).slice(0, misses)),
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
    // Angle brackets stop Discord from adding an embed
    `<${SITE_URL}/line>`,
  ].join("\n")
}
