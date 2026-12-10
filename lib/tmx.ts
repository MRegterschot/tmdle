export const TMX_BASE = "https://trackmania.exchange"
export const USER_AGENT = "tmdle/0.1 (prototype)"

// Fields requested from the TMX search API; nested fields use dot notation.
const FIELDS = [
  "MapId",
  "Name",
  "GbxMapName",
  "Authors",
  "Tags",
  "UploadedAt",
  "UpdatedAt",
  "Length",
  "AwardCount",
  "DownloadCount",
  "CommentCount",
  "OnlineWR",
  "VehicleName",
  "Mood",
  "MapType",
  "Difficulty",
  "AuthorBeaten",
  "OnlineRecordCount",
  "ReplayCount",
  "VideoCount",
  "Images",
  "HasThumbnail",
  "Medals.Author",
  "EmbeddedObjectsCount",
  "DisplayCost",
  "Laps",
]

export interface TmxMap {
  MapId: number
  Name: string
  GbxMapName: string
  Authors: { User: { UserId: number; Name: string }; Role: string }[]
  Tags: { TagId: number; Name: string; Color: string }[]
  UploadedAt: string
  UpdatedAt: string
  Length: number
  AwardCount: number
  DownloadCount: number
  CommentCount: number
  OnlineWR: {
    DisplayName: string
    RecordTime: number
    User: { UserId: number; Name: string } | null
  } | null
  VehicleName: string
  Mood: string
  MapType: string
  Difficulty: number
  AuthorBeaten: boolean
  OnlineRecordCount: number
  ReplayCount: number
  VideoCount: number
  Images: unknown[]
  HasThumbnail: boolean
  Medals: { Author: number }
  EmbeddedObjectsCount: number
  DisplayCost: number
  Laps: number
}

export const mapUrl = (id: number) => `${TMX_BASE}/maps/${id}`
export const thumbnailUrl = (id: number) => `${TMX_BASE}/mapthumb/${id}`

// Map ID from a URL segment, or null when it isn't a plain positive integer.
export const parseMapId = (value: string) =>
  /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null

// Thumbnail as a data URL, or null if it's missing or a format the OG renderer can't draw.
export async function fetchThumbnail(id: number) {
  try {
    const res = await fetch(thumbnailUrl(id), {
      headers: { "User-Agent": USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
    const type = res.headers.get("content-type")?.split(";")[0]
    if (!res.ok || (type !== "image/jpeg" && type !== "image/png")) return null
    const data = Buffer.from(await res.arrayBuffer()).toString("base64")
    return data ? `data:${type};base64,${data}` : null
  } catch {
    return null
  }
}

async function searchMaps(params: Record<string, string>): Promise<TmxMap[]> {
  const query = new URLSearchParams({ ...params, fields: FIELDS.join(",") })
  const res = await fetch(`${TMX_BASE}/api/maps?${query}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`TMX responded with ${res.status}`)
  const data = (await res.json()) as { Results?: TmxMap[] }
  return data.Results ?? []
}

export async function fetchRandomMap(): Promise<TmxMap> {
  const [map] = await searchMaps({ random: "1", count: "1" })
  if (!map) throw new Error("TMX returned no map")
  return map
}

// Returns the maps that still exist, in the order of the requested IDs.
export async function fetchMapsByIds(ids: number[]): Promise<TmxMap[]> {
  const maps = await searchMaps({
    id: ids.join(","),
    count: String(ids.length),
  })
  const byId = new Map(maps.map((m) => [m.MapId, m]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}
