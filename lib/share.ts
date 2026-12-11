import { medalFor, type ScoredMap } from "@/lib/scoring"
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

// The shared link's embed shows this map's thumbnail.
export const shareUrl = (mapId: number) => `${SITE_URL}/map/${mapId}`

const fmt = (n: number) => n.toLocaleString("en")

interface DailyShare {
  number: number
  score: ScoredMap
  mapName: string
  mapId: number
}

// Daily result text for sharing.
export function dailyShareText({ number, score, mapName, mapId }: DailyShare) {
  const medal = medalFor(score.total)
  const medalText = medal ? `${medal.emoji} ${medal.name}` : "🏁 No medal"
  const badges = score.badges.map((b) => `${b.emoji} ${b.name}`).join(", ")
  return [
    `TMdle Daily #${number} · ${medalText}`,
    `${fmt(score.total)} points`,
    `🗺️ ${mapName}`,
    categoryGrid(score),
    badges && `🏅 ${badges}`,
    shareUrl(mapId),
  ]
    .filter(Boolean)
    .join("\n")
}
