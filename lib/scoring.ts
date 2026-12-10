import {
  BONUS_GROUPS,
  COMBO_BADGES,
  earnedBonusBadges,
  earnedComboBadges,
} from "@/lib/bonus-badges"
import type { TmxMap } from "@/lib/tmx"

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary"

export interface CategoryResult {
  id: string
  label: string
  description: string
  points: number
  detail: string
}

export interface BadgeDef {
  id: string
  name: string
  description: string
  rarity: Rarity
  points: number
  emoji: string
}

export interface ScoredMap {
  categories: CategoryResult[]
  badges: BadgeDef[]
  categoryTotal: number
  badgeTotal: number
  total: number
}

export const CATEGORY_MAX = 1000
// Category formulas produce 0-100; points are scaled up for bigger numbers.
const POINT_SCALE = 10
const DAY_MS = 86_400_000
const YEAR_MS = 365.25 * DAY_MS
export const TM2020_LAUNCH = Date.UTC(2020, 6, 1)

export const DIFFICULTIES = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
  "Lunatic",
  "Impossible",
]

// Tag weights for the Rarity category: niche tags score higher.
const TAG_WEIGHTS: Record<string, number> = {
  Race: 4,
  FullSpeed: 4,
  Tech: 4,
  SpeedTech: 5,
  Mini: 5,
  Mixed: 5,
  Dirt: 6,
  Grass: 6,
  Scenery: 6,
  Competitive: 6,
  SpeedFun: 7,
  Ice: 8,
  Offroad: 8,
  Transitional: 8,
  "Press Forward": 10,
  Endurance: 10,
  MultiLap: 10,
  Remake: 10,
  Plastic: 10,
  Water: 12,
  Obstacle: 12,
  Signature: 12,
  Bumper: 14,
  Fragile: 14,
  Reactor: 14,
  "Slow Motion": 14,
  Nascar: 14,
  Freestyle: 14,
  Wood: 14,
  Pipes: 14,
  Magnet: 14,
  Tower: 14,
  Platform: 18,
  Trial: 18,
  Kacky: 18,
  LOL: 18,
  ZrT: 18,
  Arena: 18,
  SnowCar: 18,
  RallyCar: 18,
  DesertCar: 18,
  MixedCar: 20,
  Bobsleigh: 20,
  Puzzle: 20,
  Pathfinding: 20,
  "Moving Items": 20,
  Precision: 20,
  SpeedDrift: 22,
  Stunt: 22,
  Minigame: 22,
  Royal: 22,
  FlagRush: 22,
  RPG: 25,
  "RPG-Immersive": 28,
  Backwards: 25,
  "Engine Off": 25,
  Underwater: 25,
  Bugslide: 25,
  Mudslide: 25,
  "No Brakes": 25,
  "Cruise Control": 25,
  "No Steering": 28,
  "No Grip": 28,
  Clones: 25,
  "Custom Camera": 25,
  Freeblocking: 15,
  SpeedMapping: 15,
  "Altered Nadeo": 20,
  "Altered Community": 20,
  "Base Map": 10,
  Educational: 25,
  Turtle: 30,
  Sausage: 30,
}
const DEFAULT_TAG_WEIGHT = 15

// TMX spells tags inconsistently ("No Grip" vs "NoGrip"), so compare normalized names.
const normTag = (name: string) => name.replace(/[\s-]/g, "").toLowerCase()
const NORM_TAG_WEIGHTS = Object.fromEntries(
  Object.entries(TAG_WEIGHTS).map(([k, v]) => [normTag(k), v])
)

const clamp = (n: number) =>
  Math.round(Math.max(0, Math.min(100, n)) * POINT_SCALE)

export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const millis = ms % 1000
  const s = `${seconds.toString().padStart(minutes ? 2 : 1, "0")}.${millis.toString().padStart(3, "0")}`
  return minutes ? `${minutes}:${s}` : s
}

// Counts TM text formatting codes like $f00, $o, $i (ignores escaped $$).
export function countFormatCodes(gbxName: string): number {
  const matches = gbxName
    .replace(/\$\$/g, "")
    .match(/\$([0-9a-f]{3}|[a-z<>])/gi)
  return matches?.length ?? 0
}

function authorTime(map: TmxMap) {
  return map.Medals?.Author || map.Length
}

export function scoreCategories(map: TmxMap, now: number): CategoryResult[] {
  const uploaded = Date.parse(map.UploadedAt + "Z")
  const ageYears = Math.max(0, (now - uploaded) / YEAR_MS)
  const at = authorTime(map)
  const wr = map.OnlineWR?.RecordTime
  const tags = map.Tags ?? []
  const tagPoints = tags.reduce(
    (sum, t) => sum + (NORM_TAG_WEIGHTS[normTag(t.Name)] ?? DEFAULT_TAG_WEIGHT),
    0
  )

  let vibes = 0
  const vibeNotes: string[] = []
  if (map.Mood && map.Mood !== "Day") {
    vibes += map.Mood === "Night" ? 35 : 25
    vibeNotes.push(map.Mood)
  }
  if (map.VehicleName && map.VehicleName !== "CarSport") {
    vibes += 40
    vibeNotes.push(map.VehicleName)
  }
  if (map.MapType && map.MapType !== "TM_Race") {
    vibes += 40
    vibeNotes.push(map.MapType.replace("TM_", ""))
  }
  if (map.Laps > 1) {
    vibes += 20
    vibeNotes.push(`${map.Laps} laps`)
  }

  const formatCodes = countFormatCodes(map.GbxMapName ?? "")
  const media = (map.Images?.length ?? 0) + (map.VideoCount ?? 0)
  const craft =
    Math.min(50, (map.EmbeddedObjectsCount ?? 0) * 0.5) +
    Math.min(25, formatCodes * 3) +
    Math.min(25, media * 10)

  let speedrun = 0
  let speedrunDetail = "Nobody has driven it online yet"
  if (wr && at) {
    const gain = (at - wr) / at
    speedrun = gain > 0 ? gain * 400 : 0
    speedrunDetail =
      gain > 0
        ? `WR ${formatTime(wr)} is ${(gain * 100).toFixed(1)}% under AT`
        : `WR ${formatTime(wr)} hasn't beaten AT ${formatTime(at)}`
  }

  return [
    {
      id: "vintage",
      label: "Vintage",
      description: "Older maps score more. 180 points per year since upload.",
      points: clamp(ageYears * 18),
      detail: `Uploaded ${new Date(uploaded).toLocaleDateString("en-GB", { month: "short", year: "numeric" })} (${ageYears.toFixed(1)} years ago)`,
    },
    {
      id: "duration",
      label: "Duration",
      description:
        "Unusual lengths score more. A 40 second map scores 0, tiny or huge maps score big.",
      points: clamp(Math.abs(Math.log(Math.max(at, 1) / 40_000)) * 34),
      detail: `Author time ${formatTime(at)}`,
    },
    {
      id: "fame",
      label: "Fame",
      description: "Awards from TMX users, on a log scale.",
      points: clamp(Math.log2(map.AwardCount + 1) * 14),
      detail: `${map.AwardCount} award${map.AwardCount === 1 ? "" : "s"}`,
    },
    {
      id: "traffic",
      label: "Traffic",
      description: "Downloads plus online records, on a log scale.",
      points: clamp(
        Math.log10(map.DownloadCount + map.OnlineRecordCount + 1) * 25
      ),
      detail: `${map.DownloadCount.toLocaleString("en")} downloads, ${map.OnlineRecordCount.toLocaleString("en")} records`,
    },
    {
      id: "difficulty",
      label: "Difficulty",
      description:
        "200 points per TMX difficulty step, from Beginner to Impossible.",
      points: clamp(map.Difficulty * 20),
      detail: DIFFICULTIES[map.Difficulty] ?? "Unknown",
    },
    {
      id: "rarity",
      label: "Tag rarity",
      description: "Niche tags score more than common ones.",
      points: clamp(tagPoints),
      detail: tags.length ? tags.map((t) => t.Name).join(", ") : "No tags",
    },
    {
      id: "vibes",
      label: "Vibes",
      description: "Non-day moods, other cars, other game modes and multilap.",
      points: clamp(vibes),
      detail: vibeNotes.length
        ? vibeNotes.join(", ")
        : "Stadium car, daytime, plain race",
    },
    {
      id: "craft",
      label: "Craft",
      description:
        "Custom items, a formatted map name and screenshots or videos.",
      points: clamp(craft),
      detail: `${map.EmbeddedObjectsCount ?? 0} custom items, ${formatCodes} name codes, ${media} media`,
    },
    {
      id: "speedrun",
      label: "Speedrun",
      description: "How far the online world record beats the author time.",
      points: clamp(speedrun),
      detail: speedrunDetail,
    },
  ]
}

export const BADGES = {
  launchMonth: {
    name: "Day One",
    emoji: "🚀",
    rarity: "legendary",
    points: 1500,
    description: "Uploaded in July 2020, the month TM2020 launched",
  },
  fresh: {
    name: "Fresh Paint",
    emoji: "🎨",
    rarity: "uncommon",
    points: 250,
    description: "Uploaded in the last 30 days",
  },
  blink: {
    name: "Blink",
    emoji: "⚡",
    rarity: "rare",
    points: 500,
    description: "Author time under 10 seconds",
  },
  marathon: {
    name: "Marathon",
    emoji: "🏃",
    rarity: "epic",
    points: 1000,
    description: "Author time of 5 minutes or more",
  },
  hallOfFame: {
    name: "Hall of Fame",
    emoji: "🏆",
    rarity: "legendary",
    points: 1500,
    description: "100 or more awards",
  },
  crowdFavourite: {
    name: "Crowd Favourite",
    emoji: "💖",
    rarity: "rare",
    points: 500,
    description: "20 or more awards",
  },
  ghostTown: {
    name: "Ghost Town",
    emoji: "👻",
    rarity: "uncommon",
    points: 300,
    description: "No awards and no online records",
  },
  untouchable: {
    name: "Untouchable",
    emoji: "🛡️",
    rarity: "epic",
    points: 1000,
    description: "10+ online records and nobody beat the author time",
  },
  demolished: {
    name: "Demolished",
    emoji: "💥",
    rarity: "epic",
    points: 800,
    description: "WR is at least 25% faster than the author time",
  },
  photoFinish: {
    name: "Photo Finish",
    emoji: "📸",
    rarity: "rare",
    points: 600,
    description: "WR within 10ms of the author time",
  },
  homeTurf: {
    name: "Home Turf",
    emoji: "🏠",
    rarity: "rare",
    points: 500,
    description: "The author holds the world record",
  },
  lunatic: {
    name: "Lunatic",
    emoji: "🤪",
    rarity: "epic",
    points: 800,
    description: "Rated Lunatic or Impossible",
  },
  nightOwl: {
    name: "Night Owl",
    emoji: "🦉",
    rarity: "uncommon",
    points: 200,
    description: "Night mood",
  },
  otherCar: {
    name: "Wrong Car",
    emoji: "🚙",
    rarity: "rare",
    points: 600,
    description: "Not driven with the stadium car",
  },
  notARace: {
    name: "Not a Race",
    emoji: "🎪",
    rarity: "rare",
    points: 600,
    description: "Stunt, Platform, Royal or another non-race mode",
  },
  multilap: {
    name: "Round and Round",
    emoji: "🔁",
    rarity: "uncommon",
    points: 250,
    description: "Multilap map",
  },
  rainbow: {
    name: "Rainbow Road",
    emoji: "🌈",
    rarity: "uncommon",
    points: 250,
    description: "Map name uses 6+ formatting codes",
  },
  hoarder: {
    name: "Item Hoarder",
    emoji: "📦",
    rarity: "rare",
    points: 500,
    description: "100 or more custom items",
  },
  tagSoup: {
    name: "Tag Soup",
    emoji: "🍲",
    rarity: "uncommon",
    points: 300,
    description: "4 or more tags",
  },
  kacky: {
    name: "Pain Enjoyer",
    emoji: "😵",
    rarity: "rare",
    points: 500,
    description: "Tagged Kacky",
  },
  lol: {
    name: "Certified LOL",
    emoji: "🤡",
    rarity: "uncommon",
    points: 300,
    description: "Tagged LOL",
  },
  rpg: {
    name: "Side Quest",
    emoji: "🗺️",
    rarity: "epic",
    points: 800,
    description: "Tagged RPG",
  },
  palindrome: {
    name: "Palindrome",
    emoji: "🪞",
    rarity: "rare",
    points: 777,
    description: "Map ID reads the same backwards",
  },
  nice: {
    name: "Nice",
    emoji: "😏",
    rarity: "uncommon",
    points: 420,
    description: "Map ID contains 69 or 420",
  },
  leet: {
    name: "1337",
    emoji: "👾",
    rarity: "epic",
    points: 1337,
    description: "Map ID contains 1337",
  },
  milestone: {
    name: "Milestone",
    emoji: "🎯",
    rarity: "legendary",
    points: 2000,
    description: "Map ID is a multiple of 10,000",
  },
} satisfies Record<string, Omit<BadgeDef, "id">>

export type BadgeId = keyof typeof BADGES

export const BADGE_GROUPS: { name: string; badges: BadgeDef[] }[] = [
  {
    name: "Classics",
    badges: Object.entries(BADGES).map(([id, b]) => ({ id, ...b })),
  },
  ...BONUS_GROUPS,
  { name: "Combos", badges: COMBO_BADGES },
]

export const ALL_BADGES: BadgeDef[] = BADGE_GROUPS.flatMap((g) => g.badges)

export function earnedBadgeIds(map: TmxMap, now: number): BadgeId[] {
  const ids: BadgeId[] = []
  const uploaded = Date.parse(map.UploadedAt + "Z")
  const at = authorTime(map)
  const wr = map.OnlineWR?.RecordTime
  const tagNames = new Set((map.Tags ?? []).map((t) => normTag(t.Name)))
  const idStr = String(map.MapId)
  const authorNames = new Set(
    map.Authors?.map((a) => a.User.Name.toLowerCase())
  )
  const wrHolder = (
    map.OnlineWR?.User?.Name ??
    map.OnlineWR?.DisplayName ??
    ""
  ).toLowerCase()

  if (uploaded >= TM2020_LAUNCH && uploaded < Date.UTC(2020, 7, 1))
    ids.push("launchMonth")
  if (now - uploaded <= 30 * DAY_MS) ids.push("fresh")
  if (at > 0 && at < 10_000) ids.push("blink")
  if (at >= 300_000) ids.push("marathon")
  if (map.AwardCount >= 100) ids.push("hallOfFame")
  else if (map.AwardCount >= 20) ids.push("crowdFavourite")
  if (map.AwardCount === 0 && map.OnlineRecordCount === 0) ids.push("ghostTown")
  if (!map.AuthorBeaten && map.OnlineRecordCount >= 10) ids.push("untouchable")
  if (wr && at && (at - wr) / at >= 0.25) ids.push("demolished")
  if (wr && at && Math.abs(at - wr) <= 10) ids.push("photoFinish")
  if (wrHolder && authorNames.has(wrHolder)) ids.push("homeTurf")
  if (map.Difficulty >= 4) ids.push("lunatic")
  if (map.Mood === "Night") ids.push("nightOwl")
  if (map.VehicleName && map.VehicleName !== "CarSport") ids.push("otherCar")
  if (map.MapType && map.MapType !== "TM_Race") ids.push("notARace")
  if (map.Laps > 1) ids.push("multilap")
  if (countFormatCodes(map.GbxMapName ?? "") >= 6) ids.push("rainbow")
  if ((map.EmbeddedObjectsCount ?? 0) >= 100) ids.push("hoarder")
  if (tagNames.size >= 4) ids.push("tagSoup")
  if (tagNames.has("kacky")) ids.push("kacky")
  if (tagNames.has("lol")) ids.push("lol")
  if (tagNames.has("rpg") || tagNames.has("rpgimmersive")) ids.push("rpg")
  if (idStr.length > 2 && idStr === [...idStr].reverse().join(""))
    ids.push("palindrome")
  if (idStr.includes("69") || idStr.includes("420")) ids.push("nice")
  if (idStr.includes("1337")) ids.push("leet")
  if (map.MapId % 10_000 === 0) ids.push("milestone")
  return ids
}

export function scoreMap(map: TmxMap, now = Date.now()): ScoredMap {
  const categories = scoreCategories(map, now)
  const badges: BadgeDef[] = [
    ...earnedBadgeIds(map, now).map((id) => ({ id, ...BADGES[id] })),
    ...earnedBonusBadges(map, now),
  ]
  badges.push(...earnedComboBadges({ categories, badgeCount: badges.length }))
  const categoryTotal = categories.reduce((s, c) => s + c.points, 0)
  const badgeTotal = badges.reduce((s, b) => s + b.points, 0)
  return {
    categories,
    badges,
    categoryTotal,
    badgeTotal,
    total: categoryTotal + badgeTotal,
  }
}

// Medal thresholds, tuned on ~5,200 random TMX maps to the share of results in `top`.
// A single daily roll swings far more than a run, so each mode has its own minimum.
export const ROLLS_PER_RUN = 5
export const MEDALS = [
  {
    id: "champion",
    name: "Champion",
    emoji: "👑",
    top: 1,
    daily: 7_900,
    run: 26_500,
  },
  {
    id: "author",
    name: "Author",
    emoji: "🟢",
    top: 10,
    daily: 5_000,
    run: 21_500,
  },
  {
    id: "gold",
    name: "Gold",
    emoji: "🥇",
    top: 20,
    daily: 4_200,
    run: 19_800,
  },
  {
    id: "silver",
    name: "Silver",
    emoji: "🥈",
    top: 40,
    daily: 3_250,
    run: 17_800,
  },
  {
    id: "bronze",
    name: "Bronze",
    emoji: "🥉",
    top: 75,
    daily: 2_300,
    run: 15_000,
  },
] as const

// One roll is a daily, anything else counts as a full run.
export function medalFor(total: number, rolls = ROLLS_PER_RUN) {
  const mode = rolls === 1 ? "daily" : "run"
  return MEDALS.find((m) => total >= m[mode]) ?? null
}
