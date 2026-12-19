import { checkGuesses, playForAccount } from "@/lib/server/line"
import { currentPlayer } from "@/lib/server/session"

const noStore = { headers: { "Cache-Control": "no-store" } }

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) ?? {}
  // Freeplay rounds have an ID and never count
  const player = body.id === undefined ? await currentPlayer() : null
  if (player) {
    const played = playForAccount(player.accountId, body.date, body.guesses)
    if (played === "stale")
      return Response.json(
        { error: "Your game changed in another tab or a new day started." },
        { status: 409 }
      )
    if (played === "invalid")
      return Response.json({ error: "Invalid guess" }, { status: 400 })
    return Response.json(played, noStore)
  }
  // Don't quietly turn an expected leaderboard game into a guest game
  if (body.ranked)
    return Response.json(
      { error: "Your session expired. Sign in again." },
      { status: 401 }
    )
  const checked = checkGuesses(body)
  if (!checked)
    return Response.json({ error: "Invalid guess" }, { status: 400 })
  return Response.json(checked.progress, noStore)
}
