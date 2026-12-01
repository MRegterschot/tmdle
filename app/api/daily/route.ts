import { type NextRequest } from "next/server"

import {
  DAILY_MAP_COUNT,
  candidateIds,
  dailyNumber,
  isValidDate,
  utcDate,
} from "@/lib/daily"
import { fetchMapsByIds, type TmxMap } from "@/lib/tmx"

// Past dailies never change, so keep them in memory per server instance.
const cache = new Map<string, TmxMap[]>()

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date") ?? utcDate()
  const tomorrow = utcDate(new Date(Date.now() + 86_400_000))
  if (!isValidDate(date) || date > tomorrow || dailyNumber(date) < 1) {
    return Response.json({ error: "Invalid date" }, { status: 400 })
  }

  try {
    let maps = cache.get(date)
    if (!maps) {
      maps = (await fetchMapsByIds(candidateIds(date))).slice(
        0,
        DAILY_MAP_COUNT
      )
      if (maps.length < DAILY_MAP_COUNT)
        throw new Error("Not enough maps for this daily")
      cache.set(date, maps)
    }
    return Response.json(
      { date, number: dailyNumber(date), maps },
      { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return Response.json({ error: message }, { status: 502 })
  }
}
