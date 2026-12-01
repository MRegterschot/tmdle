import { medalFor, type ScoredMap } from "@/lib/scoring"

// Share-grid square per roll, by per-map score.
export function square(total: number) {
  if (total >= 3800) return "🟧"
  if (total >= 3000) return "🟪"
  if (total >= 2400) return "🟦"
  if (total >= 1800) return "🟩"
  return "⬜"
}

export function shareText(title: string, scores: ScoredMap[]) {
  const total = scores.reduce((s, r) => s + r.total, 0)
  const medal = medalFor(total)
  const badges = scores.reduce((s, r) => s + r.badges.length, 0)
  return [
    `${title} 🏁 ${total.toLocaleString("en")} pts ${medal ? `${medal.emoji} ${medal.name}` : ""}`.trim(),
    scores.map((r) => square(r.total)).join(""),
    `${badges} badge${badges === 1 ? "" : "s"}`,
  ].join("\n")
}
