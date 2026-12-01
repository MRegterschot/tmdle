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

export async function fetchRandomMap(): Promise<TmxMap> {
  const params = new URLSearchParams({
    random: "1",
    count: "1",
    fields: FIELDS.join(","),
  })
  const res = await fetch(`${TMX_BASE}/api/maps?${params}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`TMX responded with ${res.status}`)
  const data = (await res.json()) as { Results?: TmxMap[] }
  const map = data.Results?.[0]
  if (!map) throw new Error("TMX returned no map")
  return map
}
