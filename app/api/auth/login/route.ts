import { randomBytes } from "node:crypto"
import { cookies } from "next/headers"

import { SITE_URL } from "@/lib/site"
import { authorizeUrl } from "@/lib/server/nadeo"
import { cookieOptions } from "@/lib/server/session"

export async function GET() {
  try {
    const state = randomBytes(24).toString("base64url")
    const url = authorizeUrl(state)
    ;(await cookies()).set("tmdle_oauth_state", state, {
      ...cookieOptions,
      maxAge: 600,
    })
    return Response.redirect(url, 302)
  } catch (error) {
    console.error("Login failed", error)
    return Response.redirect(`${SITE_URL}/?login=failed`, 302)
  }
}
