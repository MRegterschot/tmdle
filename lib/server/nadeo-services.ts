import type { MapOption } from "@/lib/line"
import { EMC_MAPS } from "@/lib/server/emc-maps"
import { ESPORTS_CAMPAIGNS } from "@/lib/server/esports-maps"
import { nadeoSlot } from "@/lib/server/rate-limit"
import { stripTmFormat } from "@/lib/tm-format"
import { USER_AGENT } from "@/lib/tmx"

// The game's own web services, used with a service account. These are separate
// from the public OAuth API in nadeo.ts.
const CORE = "https://prod.trackmania.core.nadeo.online"
const LIVE = "https://live-services.trackmania.nadeo.live"
// Runs to consider per map, in case the record's replay is broken
const TOP_RUNS = 5
// Keeps the URL under the API's 8 KB limit
const UIDS_PER_REQUEST = 200
// Every week since they started in 2024, with room to spare
const SHORTS_WEEKS = 500

export interface CampaignMap extends MapOption {
  mapId: string
  thumbnailUrl: string
  fileUrl: string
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

export interface Run {
  accountId: string
  time: number
  url: string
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
    // Maps of every official campaign, newest campaign first, then EMC, the
    // esports events and the Weekly Shorts.
    async campaignMaps(): Promise<CampaignMap[]> {
      const res = await request(
        `${LIVE}/api/campaign/official?length=100&offset=0`,
        live
      )
      const { campaignList } = (await res.json()) as {
        campaignList: { name: string; playlist: { mapUid: string }[] }[]
      }
      const shorts = await request(
        `${LIVE}/api/campaign/weekly-shorts?length=${SHORTS_WEEKS}&offset=0`,
        live
      )
      const { campaignList: weeks } = (await shorts.json()) as {
        campaignList: {
          year: number
          week: number
          startTimestamp: number
          playlist: { mapUid: string }[]
        }[]
      }
      const campaigns = new Map([
        ...campaignList.flatMap((c) =>
          c.playlist.map((m) => [m.mapUid, c.name] as const)
        ),
        ...EMC_MAPS,
        ...ESPORTS_CAMPAIGNS.flatMap(([campaign, uids]) =>
          uids.map((uid) => [uid, campaign] as const)
        ),
        ...weeks
          // Next week's maps can already be listed
          .filter((w) => w.startTimestamp * 1000 <= Date.now())
          .flatMap((w) =>
            w.playlist.map(
              (m) =>
                [m.mapUid, `Weekly Shorts ${w.year} Week ${w.week}`] as const
            )
          ),
      ])
      const uids = [...campaigns.keys()]

      const infos = new Map<
        string,
        {
          mapUid: string
          mapId: string
          name: string
          thumbnailUrl: string
          fileUrl: string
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
          // Event maps are named "EMC - Name" or "TMWT25 - Name", with varying spaces.
          // The year would give the campaign away.
          name: stripTmFormat(info.name)
            .replace(/^\s*(EMC|TMW[CT]\d*|XPEVO\d*)\s*-\s*/i, "")
            .trim(),
          campaign: campaigns.get(uid)!,
          mapId: info.mapId,
          thumbnailUrl: info.thumbnailUrl,
          fileUrl: info.fileUrl,
          hasClones: info.hasClones,
        }
      })
    },

    // The best runs of a map, fastest first.
    async topRuns(map: CampaignMap): Promise<Run[]> {
      const top = await request(
        `${LIVE}/api/token/leaderboard/group/Personal_Best/map/${map.uid}/top?onlyWorld=true&length=${TOP_RUNS}&offset=0`,
        live
      )
      const { tops } = (await top.json()) as {
        tops?: { top: { accountId: string }[] }[]
      }
      const accounts = tops?.[0]?.top.map((t) => t.accountId) ?? []
      if (!accounts.length) return []

      const params = new URLSearchParams({
        accountIdList: accounts.join(),
        mapId: map.mapId,
        gameMode: map.hasClones ? "TimeAttackClone" : "TimeAttack",
      })
      const res = await request(
        `${CORE}/v2/mapRecords/by-account/?${params}`,
        core
      )
      const records = (await res.json()) as {
        accountId: string
        url: string
        recordScore: { time: number }
      }[]
      return (
        records
          .map((r) => ({
            accountId: r.accountId,
            time: r.recordScore.time,
            url: r.url,
          }))
          // Equal times keep the leaderboard's order: the first to drive it leads
          .sort(
            (a, b) =>
              a.time - b.time ||
              accounts.indexOf(a.accountId) - accounts.indexOf(b.accountId)
          )
      )
    },
  }
}
