import type { LineDaily } from "@/lib/line"
import { accountProgress, todaysLine } from "@/lib/server/line"
import { currentPlayer } from "@/lib/server/session"

// Reads the database, so it can't be prerendered at build time
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const puzzle = await todaysLine()
    const player = await currentPlayer()
    const daily: LineDaily = {
      ...puzzle,
      ranked: !!player,
      progress: player && accountProgress(player.accountId, puzzle.date),
    }
    return Response.json(daily, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    console.error("Line puzzle failed:", error)
    return Response.json(
      { error: "Couldn't load today's line. Try again in a minute." },
      { status: 502 }
    )
  }
}
