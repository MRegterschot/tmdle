import { CATEGORY_MAX, medalFor, type ScoredMap } from "@/lib/scoring"
import { SITE_URL } from "@/lib/site"

const SQUARES = ["⬛", "🟥", "🟨", "🟩", "🟦", "🟪"]
const TIER_MINS = [150, 350, 550, 750, 900]

// 0 (worst) to 5 (best) for a category's 0-1000 points; picks its square and its sound.
export const categoryTier = (points: number) =>
  TIER_MINS.filter((min) => points >= min).length

// One square per category, Wordle style.
export const categorySquare = (points: number) => SQUARES[categoryTier(points)]

export const categoryGrid = (score: ScoredMap) =>
  score.categories.map((c) => categorySquare(c.points)).join("")

// Same order as scoreCategories; shared links store only the points.
export const CATEGORY_LABELS = [
  "Vintage",
  "Duration",
  "Fame",
  "Traffic",
  "Difficulty",
  "Tag rarity",
  "Vibes",
  "Craft",
  "Speedrun",
]

export interface SharedResult {
  categories: number[]
  badgeTotal: number
  total: number
}

// Two base-36 characters per category, then the badge total.
export const encodeResult = (score: ScoredMap) =>
  score.categories.map((c) => c.points.toString(36).padStart(2, "0")).join("") +
  score.badgeTotal.toString(36)

const RESULT_RE = new RegExp(
  `^([0-9a-z]{${CATEGORY_LABELS.length * 2}})(0|[1-9a-z][0-9a-z]{0,3})$`
)

// Points from a shared URL segment, or null when it isn't a valid result.
export function parseResult(value: string): SharedResult | null {
  const match = RESULT_RE.exec(value)
  if (!match) return null
  const categories = match[1].match(/../g)!.map((p) => parseInt(p, 36))
  if (categories.some((p) => p > CATEGORY_MAX)) return null
  const badgeTotal = parseInt(match[2], 36)
  const total = categories.reduce((sum, p) => sum + p, badgeTotal)
  return { categories, badgeTotal, total }
}

// The shared link's embed shows this map's name, thumbnail and points breakdown.
export const sharePath = (mapId: number, score: ScoredMap) =>
  `/map/${mapId}/${encodeResult(score)}`

interface DailyShare {
  number: number
  score: ScoredMap
  mapId: number
}

// Daily result text for sharing; the map name and points are in the link's embed.
export function dailyShareText({ number, score, mapId }: DailyShare) {
  const medal = medalFor(score.total)
  const medalText = medal ? `${medal.emoji} ${medal.name}` : "🏁 No medal"
  const badges = score.badges.map((b) => `${b.emoji} ${b.name}`).join(", ")
  return [
    `TMdle Daily #${number} · ${medalText}`,
    categoryGrid(score),
    badges && `🏅 ${badges}`,
    SITE_URL + sharePath(mapId, score),
  ]
    .filter(Boolean)
    .join("\n")
}
