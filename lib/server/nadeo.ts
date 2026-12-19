import { SITE_URL } from "@/lib/site"
import { nadeoSlot } from "@/lib/server/rate-limit"
import type { Player } from "@/lib/server/store"
import { USER_AGENT } from "@/lib/tmx"

const API = "https://api.trackmania.com"
// Must match the redirect URL registered at api.trackmania.com exactly
const REDIRECT_URI = `${SITE_URL}/api/auth/callback/nadeo`

function credentials() {
  const id = process.env.TRACKMANIA_CLIENT_ID
  const secret = process.env.TRACKMANIA_CLIENT_SECRET
  if (!id || !secret) throw new Error("Trackmania OAuth is not configured")
  return { id, secret }
}

export function authorizeUrl(state: string) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: credentials().id,
    redirect_uri: REDIRECT_URI,
    state,
  })
  return `${API}/oauth/authorize?${params}`
}

async function request(path: string, init: RequestInit) {
  await nadeoSlot()
  const res = await fetch(API + path, {
    ...init,
    headers: { ...init.headers, "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Nadeo ${path} responded with ${res.status}`)
  return res.json()
}

// Trades the callback code for the player; the access token isn't kept.
export async function fetchPlayer(code: string): Promise<Player> {
  const { id, secret } = credentials()
  const { access_token } = await request("/api/access_token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: id,
      client_secret: secret,
      code,
      redirect_uri: REDIRECT_URI,
    }),
  })
  const user = await request("/api/user", {
    headers: { Authorization: `Bearer ${access_token}` },
  })
  if (!user?.accountId || !user.displayName)
    throw new Error("Nadeo returned no user")
  return { accountId: user.accountId, name: user.displayName }
}

// Needs only the app's own credentials, no signed-in player.
export async function fetchDisplayName(accountId: string): Promise<string> {
  const { id, secret } = credentials()
  const { access_token } = await request("/api/access_token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: id,
      client_secret: secret,
    }),
  })
  const names = await request(
    `/api/display-names?${new URLSearchParams({ "accountId[]": accountId })}`,
    { headers: { Authorization: `Bearer ${access_token}` } }
  )
  if (!names?.[accountId]) throw new Error("Nadeo returned no display name")
  return names[accountId]
}
