import { randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import type { NextRequest } from "next/server"

import { SITE_URL } from "@/lib/site"
import { authorizeUrl } from "@/lib/server/nadeo"
import { cookieOptions, returnPath } from "@/lib/server/session"

export async function GET(request: NextRequest) {
  const from = returnPath(request.nextUrl.searchParams.get("from"))
  try {
    const state = randomBytes(24).toString("base64url")
    const url = authorizeUrl(state)
    const jar = await cookies()
    const options = { ...cookieOptions, maxAge: 600 }
    jar.set("tmdle_oauth_state", state, options)
    jar.set("tmdle_oauth_from", from, options)
    return Response.redirect(url, 302)
  } catch (error) {
    console.error("Login failed", error)
    return Response.redirect(`${SITE_URL}${from}?login=failed`, 302)
  }
}
