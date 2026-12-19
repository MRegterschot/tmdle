import type { NextRequest } from "next/server"

import { dailyDate } from "@/lib/daily"
import { BOARDS } from "@/lib/leaderboard"
import { currentPlayer } from "@/lib/server/session"
import { getStore } from "@/lib/server/store"

export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("board") ?? "today"
  const board = BOARDS.find((b) => b === param)
  if (!board) return Response.json({ error: "Invalid board" }, { status: 400 })
  const player = await currentPlayer()
  return Response.json(
    getStore().getLineLeaderboard(
      board,
      dailyDate(),
      player?.accountId ?? null
    ),
    { headers: { "Cache-Control": "no-store" } }
  )
}
