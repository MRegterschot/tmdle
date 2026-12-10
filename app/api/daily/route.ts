import { type NextRequest } from "next/server"

import {
  DAILY_DECOYS,
  candidateIds,
  dailyDate,
  dailyNumber,
  isValidDate,
} from "@/lib/daily"
import { fetchMapsByIds, type TmxMap } from "@/lib/tmx"

type Decoy = Pick<TmxMap, "MapId" | "Name" | "GbxMapName" | "HasThumbnail">
interface DailyPayload {
  date: string
  number: number
  decoys: Decoy[]
}

// Past dailies never change, so keep them in memory per server instance.
const cache = new Map<string, DailyPayload>()

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? dailyDate()
  const tomorrow = dailyDate(new Date(Date.now() + 86_400_000))
  if (!isValidDate(date) || date > tomorrow || dailyNumber(date) < 1) {
    return Response.json({ error: "Invalid date" }, { status: 400 })
  }

  try {
    let payload = cache.get(date)
    if (!payload) {
      // Decoys for the roll animation; each player's actual map comes from /api/roll
      const maps = await fetchMapsByIds(candidateIds(date))
      if (!maps.length) throw new Error("No maps found for this daily")
      const decoys = maps
        .slice(0, DAILY_DECOYS)
        .map(({ MapId, Name, GbxMapName, HasThumbnail }) => ({
          MapId,
          Name,
          GbxMapName,
          HasThumbnail,
        }))
      payload = { date, number: dailyNumber(date), decoys }
      cache.set(date, payload)
    }
    return Response.json(payload, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return Response.json({ error: message }, { status: 502 })
  }
}
