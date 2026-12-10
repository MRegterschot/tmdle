import { cookies } from "next/headers"
import type { NextRequest } from "next/server"

import { SITE_URL } from "@/lib/site"
import { fetchPlayer } from "@/lib/server/nadeo"
import { startSession } from "@/lib/server/session"
import { getStore } from "@/lib/server/store"

export async function GET(request: NextRequest) {
  const jar = await cookies()
  const expected = jar.get("tmdle_oauth_state")?.value
  jar.delete("tmdle_oauth_state")
  try {
    const code = request.nextUrl.searchParams.get("code")
    const state = request.nextUrl.searchParams.get("state")
    // Without a matching state someone else could have started this login
    if (!code || !expected || state !== expected)
      throw new Error("Missing code or state mismatch")
    const player = await fetchPlayer(code)
    getStore().savePlayer(player)
    await startSession(player.accountId)
    return Response.redirect(SITE_URL, 302)
  } catch (error) {
    console.error("Login failed", error)
    return Response.redirect(`${SITE_URL}/?login=failed`, 302)
  }
}
