import type { MapOption } from "@/lib/line"
import { nadeoSlot } from "@/lib/server/rate-limit"
import { stripTmFormat } from "@/lib/tm-format"
import { USER_AGENT } from "@/lib/tmx"

// The game's own web services, used with a service account. These are separate
// from the public OAuth API in nadeo.ts.
const CORE = "https://prod.trackmania.core.nadeo.online"
const LIVE = "https://live-services.trackmania.nadeo.live"
// Keeps the URL under the API's 8 KB limit
const UIDS_PER_REQUEST = 200

export interface CampaignMap extends MapOption {
  mapId: string
  thumbnailUrl: string
  hasClones: boolean
}

async function request(url: string, init: RequestInit = {}) {
  await nadeoSlot()
  const res = await fetch(url, {
    ...init,
    headers: { ...init.headers, "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok)
    throw new Error(
      `Nadeo ${new URL(url).pathname} responded with ${res.status}`
    )
  return res
}

export const download = async (url: string) =>
  Buffer.from(await (await request(url)).arrayBuffer())

async function login(audience: "NadeoServices" | "NadeoLiveServices") {
  const user = process.env.NADEO_SERVICE_LOGIN
  const password = process.env.NADEO_SERVICE_PASSWORD
  if (!user || !password)
    throw new Error("Nadeo service account is not configured")
  const res = await request(`${CORE}/v2/authentication/token/basic`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`,
    },
    body: JSON.stringify({ audience }),
  })
  const { accessToken } = (await res.json()) as { accessToken: string }
  return { headers: { Authorization: `nadeo_v1 t=${accessToken}` } }
}

export async function connect() {
  const core = await login("NadeoServices")
  const live = await login("NadeoLiveServices")

  return {
    // Maps of every official campaign, newest campaign first.
    async campaignMaps(): Promise<CampaignMap[]> {
      const res = await request(
        `${LIVE}/api/campaign/official?length=100&offset=0`,
        live
      )
      const { campaignList } = (await res.json()) as {
        campaignList: { name: string; playlist: { mapUid: string }[] }[]
      }
      const campaigns = new Map(
        campaignList.flatMap((c) =>
          c.playlist.map((m) => [m.mapUid, c.name] as const)
        )
      )
      const uids = [...campaigns.keys()]

      const infos = new Map<
        string,
        {
          mapUid: string
          mapId: string
          name: string
          thumbnailUrl: string
          hasClones: boolean
        }
      >()
      for (let i = 0; i < uids.length; i += UIDS_PER_REQUEST) {
        const list = uids.slice(i, i + UIDS_PER_REQUEST).join()
        const res = await request(
          `${CORE}/maps/by-uid/?mapUidList=${list}`,
          core
        )
        for (const info of await res.json()) infos.set(info.mapUid, info)
      }

      return uids.flatMap((uid) => {
        const info = infos.get(uid)
        if (!info) return []
        return {
          uid,
          name: stripTmFormat(info.name).trim(),
          campaign: campaigns.get(uid)!,
          mapId: info.mapId,
          thumbnailUrl: info.thumbnailUrl,
          hasClones: info.hasClones,
        }
      })
    },

    // The world record's time and replay file, or null if there's no record.
    async worldRecord(map: CampaignMap) {
      const top = await request(
        `${LIVE}/api/token/leaderboard/group/Personal_Best/map/${map.uid}/top?onlyWorld=true&length=1&offset=0`,
        live
      )
      const { tops } = (await top.json()) as {
        tops?: { top: { accountId: string }[] }[]
      }
      const accountId = tops?.[0]?.top[0]?.accountId
      if (!accountId) return null

      const params = new URLSearchParams({
        accountIdList: accountId,
        mapId: map.mapId,
        gameMode: map.hasClones ? "TimeAttackClone" : "TimeAttack",
      })
      const res = await request(
        `${CORE}/v2/mapRecords/by-account/?${params}`,
        core
      )
      const [record] = (await res.json()) as {
        url: string
        recordScore: { time: number }
      }[]
      if (!record) return null
      return {
        time: record.recordScore.time,
        replay: await download(record.url),
      }
    },
  }
}
