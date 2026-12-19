import { cookies } from "next/headers"

import { SITE_URL } from "@/lib/site"
import { SESSION_DAYS, getStore } from "@/lib/server/store"

const SESSION_COOKIE = "tmdle_session"

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: SITE_URL.startsWith("https:"),
  path: "/",
} as const

// Where to go after signing in. A fixed list, so a link can't redirect elsewhere.
export const returnPath = (from: string | null | undefined) =>
  from === "/line" ? from : "/"

export async function currentPlayer() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return token ? getStore().getSessionPlayer(token) : null
}

export async function startSession(accountId: string) {
  const token = getStore().createSession(accountId)
  ;(await cookies()).set(SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: SESSION_DAYS * 86_400,
  })
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) getStore().deleteSession(token)
  jar.delete(SESSION_COOKIE)
}
