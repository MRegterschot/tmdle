import { medalFor, type ScoredMap } from "@/lib/scoring"
import { SITE_URL } from "@/lib/site"

// Share-grid square per roll, by per-map score.
export function square(total: number) {
  if (total >= 3800) return "🟧"
  if (total >= 3000) return "🟪"
  if (total >= 2400) return "🟦"
  if (total >= 1800) return "🟩"
  return "⬜"
}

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

const fmt = (n: number) => n.toLocaleString("en")

export function shareText(title: string, scores: ScoredMap[]) {
  const total = scores.reduce((s, r) => s + r.total, 0)
  const medal = medalFor(total, scores.length)
  const badges = scores.reduce((s, r) => s + r.badges.length, 0)
  return [
    `${title} 🏁 ${fmt(total)} pts ${medal ? `${medal.emoji} ${medal.name}` : ""}`.trim(),
    scores.map((r) => square(r.total)).join(""),
    `${badges} badge${badges === 1 ? "" : "s"}`,
    SITE_URL,
  ].join("\n")
}

interface DailyShare {
  number: number
  score: ScoredMap
  mapName: string
  discord?: boolean
}

// Daily result; the Discord version uses markdown.
export function dailyShareText({
  number,
  score,
  mapName,
  discord,
}: DailyShare) {
  const medal = medalFor(score.total, 1)
  const medalText = medal ? `${medal.emoji} ${medal.name}` : "🏁 No medal"
  const badges = score.badges.map((b) => `${b.emoji} ${b.name}`).join(", ")
  const bold = (s: string) => (discord ? `**${s}**` : s)
  return [
    `${bold(`TMdle Daily #${number}`)} · ${medalText}`,
    `${bold(fmt(score.total))} points`,
    `🗺️ ${mapName}`,
    categoryGrid(score),
    badges && `🏅 ${badges}`,
    SITE_URL,
  ]
    .filter(Boolean)
    .join("\n")
}
