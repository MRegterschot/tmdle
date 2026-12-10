import { cookies } from "next/headers"
import type { NextRequest } from "next/server"

import { dailyDate } from "@/lib/daily"
import type { DailyRoll } from "@/lib/leaderboard"
import { scoreDaily } from "@/lib/scoring"
import { cookieOptions, currentPlayer } from "@/lib/server/session"
import { getStore } from "@/lib/server/store"
import { fetchMapsByIds, fetchRandomMap, parseMapId } from "@/lib/tmx"

const GUEST_COOKIE = "tmdle_guest_roll"

async function rollForAccount(accountId: string, date: string) {
  const store = getStore()
  const existing = store.getDaily(accountId, date)
  if (existing) return existing
  const map = await fetchRandomMap()
  return store.saveDaily(accountId, date, scoreDaily(map, date).total, map)
}

// The cookie is easy to clear, which is fine: guest rolls never reach the leaderboard.
async function rollForGuest(date: string): Promise<DailyRoll> {
  const jar = await cookies()
  const [rolledOn, id] = jar.get(GUEST_COOKIE)?.value.split("_") ?? []
  const mapId = rolledOn === date ? parseMapId(id ?? "") : null
  const [previous] = mapId ? await fetchMapsByIds([mapId]) : []
  const map = previous ?? (await fetchRandomMap())
  jar.set(GUEST_COOKIE, `${date}_${map.MapId}`, {
    ...cookieOptions,
    maxAge: 2 * 86_400,
  })
  return { date, total: scoreDaily(map, date).total, map }
}

// One roll per daily; asking again returns the same map.
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const date = dailyDate()
  if (params.get("date") !== date)
    return Response.json(
      { error: "A new daily just started, so roll that one instead." },
      { status: 409 }
    )
  const player = await currentPlayer()
  // Don't quietly turn an expected leaderboard roll into a guest roll
  if (!player && params.has("ranked"))
    return Response.json(
      { error: "Your session expired. Sign in again." },
      { status: 401 }
    )
  try {
    return Response.json(
      player
        ? await rollForAccount(player.accountId, date)
        : await rollForGuest(date),
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return Response.json({ error: message }, { status: 502 })
  }
}
