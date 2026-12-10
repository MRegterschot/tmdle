import { medalFor, type ScoredMap } from "@/lib/scoring"
import { SITE_URL } from "@/lib/site"

// One square per category (0-1000 points), Wordle style.
export function categorySquare(points: number) {
  if (points >= 900) return "🟪"
  if (points >= 750) return "🟦"
  if (points >= 550) return "🟩"
  if (points >= 350) return "🟨"
  if (points >= 150) return "🟥"
  return "⬛"
}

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
