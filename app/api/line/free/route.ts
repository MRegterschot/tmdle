import { isLineCategory } from "@/lib/line"
import { freeplayRound } from "@/lib/server/line"

// Generous next to the ~1300 maps
const MAX_SEEN = 5000

// Starts a round. `seen` holds the map UIDs the player already had.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const seen: unknown[] = Array.isArray(body?.seen) ? body.seen : []
  const category = body?.category
  if (seen.length > MAX_SEEN || !isLineCategory(category))
    return Response.json({ error: "Invalid request" }, { status: 400 })
  try {
    const round = await freeplayRound(
      category,
      seen.filter((uid): uid is string => typeof uid === "string")
    )
    return Response.json(round, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("Freeplay round failed:", error)
    return Response.json(
      { error: "Couldn't load a map. Try again in a minute." },
      { status: 502 }
    )
  }
}
