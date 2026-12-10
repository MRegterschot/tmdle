import { dailyDate } from "@/lib/daily"
import type { Account } from "@/lib/leaderboard"
import { currentPlayer } from "@/lib/server/session"
import { getStore } from "@/lib/server/store"

export async function GET() {
  const player = await currentPlayer()
  const account: Account = {
    user: player && { name: player.name },
    today: player && getStore().getDaily(player.accountId, dailyDate()),
  }
  return Response.json(account, { headers: { "Cache-Control": "no-store" } })
}
