import type { BadgeDef, CategoryResult } from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"

// Quirky badges that look at coincidences instead of map stats.

interface BonusContext {
  now: number
  id: string
  digits: number[]
  name: string
  words: string[]
  // Author time and world record in ms, 0 when unknown
  at: number
  wr: number
  uploaded: Date
}

interface BonusBadge extends BadgeDef {
  earned: (map: TmxMap, ctx: BonusContext) => boolean
}

interface ComboContext {
  categories: CategoryResult[]
  badgeCount: number
}

interface ComboBadge extends BadgeDef {
  earned: (ctx: ComboContext) => boolean
}

const YEAR_MS = 365.25 * 86_400_000

const reversed = (s: string) => [...s].reverse().join("")
const sum = (digits: number[]) => digits.reduce((a, b) => a + b, 0)

// How often each digit occurs, highest first: 337773 -> [3, 3].
function digitCounts(id: string) {
  const counts = new Map<string, number>()
  for (const d of id) counts.set(d, (counts.get(d) ?? 0) + 1)
  return [...counts.values()].sort((a, b) => b - a)
}

function isPrime(n: number) {
  if (n < 2) return false
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false
  return true
}

function hasStraight(id: string) {
  for (let i = 0; i + 4 <= id.length; i++) {
    const part = id.slice(i, i + 4)
    if ("0123456789".includes(part) || "9876543210".includes(part)) return true
  }
  return false
}

const FLIPPED: Record<string, string> = {
  "0": "0",
  "1": "1",
  "6": "9",
  "8": "8",
  "9": "6",
}
const flip = (id: string) => reversed([...id].map((d) => FLIPPED[d]).join(""))

// Digits of a time as displayed: 65432 ms -> "105432".
function timeDigits(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  const rest = String(ms % 60_000)
  return minutes ? `${minutes}${rest.padStart(5, "0")}` : rest
}

const wordList = (words: string) => new RegExp(`^(${words})s?$`, "i")
const FOOD = wordList(
  "apple|bacon|bagel|banana|bread|burger|cake|candy|cheese|cherry|chocolate|coconut|coffee|cookie|donut|egg|fries|honey|jelly|kebab|lemon|mango|melon|noodle|orange|pancake|pasta|peach|pepper|pickle|pie|pineapple|pizza|popcorn|potato|ramen|salad|salt|sandwich|sausage|soup|spaghetti|strawberry|sushi|taco|toast|tomato|waffle"
)
const ANIMAL = wordList(
  "ant|bat|bear|bee|bird|bull|bunny|butterfly|cat|cheetah|chicken|cobra|cow|crab|crocodile|dino|dog|dolphin|dragon|duck|eagle|elephant|falcon|fish|fox|frog|goat|goose|hawk|horse|kangaroo|lion|lizard|monkey|mouse|octopus|owl|panda|panther|penguin|phoenix|pig|rabbit|raven|rhino|shark|sheep|snail|snake|spider|squirrel|swan|tiger|turtle|whale|wolf|worm"
)

const LUCKY_NUMBERS: BonusBadge[] = [
  {
    id: "threeOfAKind",
    name: "Three of a Kind",
    emoji: "🎲",
    rarity: "uncommon",
    points: 250,
    description: "Map ID has the same digit exactly 3 times",
    earned: (_, { id }) => {
      const [first, second = 0] = digitCounts(id)
      return first === 3 && second < 2
    },
  },
  {
    id: "fullHouse",
    name: "Full House",
    emoji: "🃏",
    rarity: "rare",
    points: 500,
    description: "Map ID has 3 of one digit and at least 2 of another",
    earned: (_, { id }) => {
      const [first, second = 0] = digitCounts(id)
      return first === 3 && second >= 2
    },
  },
  {
    id: "fourOfAKind",
    name: "Four of a Kind",
    emoji: "🍀",
    rarity: "epic",
    points: 1000,
    description: "Map ID has the same digit 4 or more times",
    earned: (_, { id }) => digitCounts(id)[0] >= 4,
  },
  {
    id: "straight",
    name: "Straight",
    emoji: "🪜",
    rarity: "epic",
    points: 1000,
    description: "Map ID contains 4 digits in a row, like 1234 or 8765",
    earned: (_, { id }) => hasStraight(id),
  },
  {
    id: "jackpot",
    name: "Jackpot",
    emoji: "🎰",
    rarity: "legendary",
    points: 1777,
    description: "Map ID contains 777",
    earned: (_, { id }) => id.includes("777"),
  },
  {
    id: "blackjack",
    name: "Blackjack",
    emoji: "♠️",
    rarity: "uncommon",
    points: 210,
    description: "Map ID digits add up to 21",
    earned: (_, { digits }) => sum(digits) === 21,
  },
  {
    id: "prime",
    name: "Optimus Prime",
    emoji: "🤖",
    rarity: "uncommon",
    points: 230,
    description: "Map ID is a prime number",
    earned: (map) => isPrime(map.MapId),
  },
  {
    id: "square",
    name: "Fair and Square",
    emoji: "📐",
    rarity: "legendary",
    points: 1600,
    description: "Map ID is a perfect square",
    earned: (map) => Number.isInteger(Math.sqrt(map.MapId)),
  },
  {
    id: "oddball",
    name: "Oddball",
    emoji: "🎱",
    rarity: "rare",
    points: 500,
    description: "Every digit of the map ID is odd",
    earned: (_, { digits }) => digits.every((d) => d % 2 === 1),
  },
  {
    id: "evenSteven",
    name: "Even Steven",
    emoji: "⚖️",
    rarity: "rare",
    points: 500,
    description: "Every digit of the map ID is even",
    earned: (_, { digits }) => digits.every((d) => d % 2 === 0),
  },
  {
    id: "upsideDown",
    name: "Upside Down",
    emoji: "🙃",
    rarity: "legendary",
    points: 2500,
    description: "Map ID reads the same when you flip your monitor",
    earned: (_, { id }) => id.length > 2 && id === flip(id),
  },
  {
    id: "agent",
    name: "Licence to Drift",
    emoji: "🕶️",
    rarity: "epic",
    points: 1007,
    description: "Map ID contains 007",
    earned: (_, { id }) => id.includes("007"),
  },
  {
    id: "notFound",
    name: "Map Not Found",
    emoji: "🚧",
    rarity: "epic",
    points: 1040,
    description: "Map ID contains 404",
    earned: (_, { id }) => id.includes("404"),
  },
]

const CLOCKWORK: BonusBadge[] = [
  {
    id: "onTheDot",
    name: "On the Dot",
    emoji: "⏱️",
    rarity: "epic",
    points: 1000,
    description: "Author time ends in exactly .000",
    earned: (_, { at }) => at > 0 && at % 1000 === 0,
  },
  {
    id: "tripleTick",
    name: "Triple Tick",
    emoji: "🕒",
    rarity: "epic",
    points: 900,
    description: "Author time ends in 3 identical decimals, like .777",
    earned: (_, { at }) => at % 1000 !== 0 && (at % 1000) % 111 === 0,
  },
  {
    id: "timeLoop",
    name: "Time Loop",
    emoji: "♾️",
    rarity: "epic",
    points: 900,
    description: "Author time reads the same backwards, like 24.542",
    earned: (_, { at }) =>
      at >= 1000 && timeDigits(at) === reversed(timeDigits(at)),
  },
  {
    id: "theAnswer",
    name: "The Answer",
    emoji: "🌌",
    rarity: "rare",
    points: 420,
    description: "Author time of 42 seconds. Don't panic",
    earned: (_, { at }) => Math.floor(at / 1000) === 42,
  },
  {
    id: "minuteMan",
    name: "Minute Man",
    emoji: "🎖️",
    rarity: "rare",
    points: 600,
    description: "Author time within half a second of 1 minute",
    earned: (_, { at }) => Math.abs(at - 60_000) <= 500,
  },
  {
    id: "pi",
    name: "Slice of Pi",
    emoji: "🥧",
    rarity: "epic",
    points: 1314,
    description: "Author time starts with 3, 1, 4",
    earned: (_, { at }) => timeDigits(at).startsWith("314"),
  },
  {
    id: "dejaVu",
    name: "Déjà Vu",
    emoji: "👯",
    rarity: "legendary",
    points: 1500,
    description: "World record and author time differ but share all 3 decimals",
    earned: (_, { at, wr }) => wr > 0 && at !== wr && (at - wr) % 1000 === 0,
  },
  {
    id: "writtenInTheStars",
    name: "Written in the Stars",
    emoji: "✨",
    rarity: "uncommon",
    points: 300,
    description:
      "Map ID contains the author time in whole seconds (10 or more)",
    earned: (_, { at, id }) =>
      at >= 10_000 && id.includes(String(Math.floor(at / 1000))),
  },
]

const WORDPLAY: BonusBadge[] = [
  {
    id: "shouting",
    name: "CAPS LOCK",
    emoji: "📢",
    rarity: "uncommon",
    points: 250,
    description: "Map name is all capitals (5+ letters)",
    earned: (_, { name, words }) =>
      words.join("").length >= 5 &&
      name === name.toUpperCase() &&
      name !== name.toLowerCase(),
  },
  {
    id: "minimalist",
    name: "Minimalist",
    emoji: "🤏",
    rarity: "rare",
    points: 500,
    description: "Map name of 4 characters or fewer",
    earned: (_, { name }) => name.length > 0 && [...name].length <= 4,
  },
  {
    id: "novelist",
    name: "Novelist",
    emoji: "📜",
    rarity: "rare",
    points: 500,
    description: "Map name of 40 or more characters",
    earned: (_, { name }) => [...name].length >= 40,
  },
  {
    id: "alliteration",
    name: "Tongue Twister",
    emoji: "👅",
    rarity: "rare",
    points: 500,
    description: "2+ words in the map name, all starting with the same letter",
    earned: (_, { words }) =>
      words.length >= 2 &&
      words.every((w) => w.length >= 2) &&
      new Set(words.map((w) => w[0].toLowerCase())).size === 1 &&
      new Set(words.map((w) => w.toLowerCase())).size > 1,
  },
  {
    id: "vowelless",
    name: "Vwls r fr Lsrs",
    emoji: "🔇",
    rarity: "epic",
    points: 800,
    description: "Map name has 3+ letters and not a single vowel",
    earned: (_, { name }) =>
      (name.match(/[a-z]/gi)?.length ?? 0) >= 3 &&
      // Decompose accents so é counts as a vowel; other scripts don't qualify
      /^[\x00-\x7f]*$/.test(name.normalize("NFD").replace(/\p{M}/gu, "")) &&
      !/[aeiouy]/i.test(name.normalize("NFD")),
  },
  {
    id: "mirrorWord",
    name: "Racecar",
    emoji: "🏎️",
    rarity: "epic",
    points: 1000,
    description: "A word of 4+ letters in the name reads the same backwards",
    earned: (_, { words }) =>
      words.some((word) => {
        const w = word.toLowerCase()
        return w.length >= 4 && new Set(w).size > 1 && w === reversed(w)
      }),
  },
  {
    id: "alphabetSoup",
    name: "Alphabet Soup",
    emoji: "🔤",
    rarity: "rare",
    points: 600,
    description: "Map name uses 15 or more different letters of the alphabet",
    earned: (_, { name }) =>
      new Set(name.toLowerCase().match(/[a-z]/g)).size >= 15,
  },
  {
    id: "sequel",
    name: "The Sequel",
    emoji: "🎬",
    rarity: "rare",
    points: 400,
    description: "Map name ends in 2 or II. The first one was better",
    earned: (_, { name }) => /(?<![\w.,])(2|II)$/i.test(name),
  },
  {
    id: "question",
    name: "Existential Crisis",
    emoji: "❓",
    rarity: "rare",
    points: 400,
    description: "Map name contains a question mark",
    earned: (_, { name }) => name.includes("?"),
  },
  {
    id: "shipIt",
    name: "Ship It",
    emoji: "🧪",
    rarity: "rare",
    points: 500,
    description: "Uploaded with test, WIP, beta or untitled in the name",
    earned: (_, { words }) =>
      words.some((w) =>
        /^(test|testing|testmap|wip|beta|alpha|prototype|untitled|unnamed)$/i.test(
          w
        )
      ),
  },
  {
    id: "egoTrip",
    name: "Ego Trip",
    emoji: "🤳",
    rarity: "rare",
    points: 500,
    description: "The author put their own name in the map name",
    earned: (map, { name }) =>
      (map.Authors ?? []).some(
        ({ User }) =>
          User.Name.length >= 3 &&
          name.toLowerCase().includes(User.Name.toLowerCase())
      ),
  },
  {
    id: "snackBreak",
    name: "Snack Break",
    emoji: "🍕",
    rarity: "epic",
    points: 800,
    description: "Map name contains something edible",
    earned: (_, { words }) => words.some((w) => FOOD.test(w)),
  },
  {
    id: "petDay",
    name: "Bring Your Pet",
    emoji: "🐾",
    rarity: "epic",
    points: 800,
    description: "Map name contains an animal",
    earned: (_, { words }) => words.some((w) => ANIMAL.test(w)),
  },
  {
    id: "liar",
    name: "Liar, Liar",
    emoji: "🤥",
    rarity: "legendary",
    points: 2000,
    description: "Called easy, chill or simple, but rated Expert or harder",
    earned: (map, { words }) =>
      map.Difficulty >= 3 &&
      words.some((w) =>
        /^(easy|simple|chill|relax|relaxing|beginner)$/i.test(w)
      ),
  },
]

const onDay = (d: Date, month: number, ...days: number[]) =>
  d.getUTCMonth() === month - 1 && days.includes(d.getUTCDate())

const CALENDAR: BonusBadge[] = [
  {
    id: "anniversary",
    name: "Happy Birthday",
    emoji: "🎂",
    rarity: "legendary",
    points: 1500,
    description: "Uploaded on this exact day in an earlier year",
    earned: (_, { now, uploaded }) => {
      const today = new Date(now)
      return (
        today.getUTCFullYear() > uploaded.getUTCFullYear() &&
        onDay(uploaded, today.getUTCMonth() + 1, today.getUTCDate())
      )
    },
  },
  {
    id: "friday13",
    name: "Friday the 13th",
    emoji: "🔪",
    rarity: "epic",
    points: 1313,
    description: "Uploaded on a Friday the 13th",
    earned: (_, { uploaded }) =>
      uploaded.getUTCDay() === 5 && uploaded.getUTCDate() === 13,
  },
  {
    id: "spooky",
    name: "Trick or Track",
    emoji: "🎃",
    rarity: "legendary",
    points: 1500,
    description: "Uploaded on Halloween",
    earned: (_, { uploaded }) => onDay(uploaded, 10, 31),
  },
  {
    id: "christmas",
    name: "Under the Tree",
    emoji: "🎄",
    rarity: "epic",
    points: 1225,
    description: "Uploaded on 24, 25 or 26 December",
    earned: (_, { uploaded }) => onDay(uploaded, 12, 24, 25, 26),
  },
  {
    id: "newYear",
    name: "Hangover Build",
    emoji: "🍾",
    rarity: "legendary",
    points: 1500,
    description: "Uploaded on New Year's Day",
    earned: (_, { uploaded }) => onDay(uploaded, 1, 1),
  },
  {
    id: "aprilFools",
    name: "April Fool",
    emoji: "🎭",
    rarity: "legendary",
    points: 1500,
    description: "Uploaded on 1 April",
    earned: (_, { uploaded }) => onDay(uploaded, 4, 1),
  },
  {
    id: "leapDay",
    name: "Leap of Faith",
    emoji: "🐸",
    rarity: "legendary",
    points: 2900,
    description: "Uploaded on 29 February",
    earned: (_, { uploaded }) => onDay(uploaded, 2, 29),
  },
  {
    id: "insomniac",
    name: "Insomniac",
    emoji: "🥱",
    rarity: "uncommon",
    points: 300,
    description: "Uploaded between 03:00 and 05:00 UTC",
    earned: (_, { uploaded }) => [3, 4].includes(uploaded.getUTCHours()),
  },
  {
    id: "makeAWish",
    name: "Make a Wish",
    emoji: "🌠",
    rarity: "legendary",
    points: 2000,
    description: "Uploaded at 11:11 or 22:22 UTC",
    earned: (_, { uploaded }) =>
      ["11:11", "22:22"].includes(uploaded.toISOString().slice(11, 16)),
  },
]

const COMMUNITY: BonusBadge[] = [
  {
    id: "teamwork",
    name: "Teamwork",
    emoji: "🤝",
    rarity: "epic",
    points: 800,
    description: "Built by 2 or more authors",
    earned: (map) => (map.Authors?.length ?? 0) >= 2,
  },
  {
    id: "chatty",
    name: "Talk of the Town",
    emoji: "💬",
    rarity: "epic",
    points: 900,
    description: "5 or more comments",
    earned: (map) => map.CommentCount >= 5,
  },
  {
    id: "drama",
    name: "Drama",
    emoji: "🍿",
    rarity: "epic",
    points: 1000,
    description: "2+ comments, and more comments than awards",
    earned: (map) => map.CommentCount >= 2 && map.CommentCount > map.AwardCount,
  },
  {
    id: "hiddenGem",
    name: "Hidden Gem",
    emoji: "💎",
    rarity: "epic",
    points: 1000,
    description: "3 or more awards with under 150 downloads",
    earned: (map) => map.AwardCount >= 3 && map.DownloadCount < 150,
  },
  {
    id: "perfectionist",
    name: "Perfectionist",
    emoji: "🧐",
    rarity: "epic",
    points: 900,
    description: "Still being updated a year or more after upload",
    earned: (map, { uploaded }) =>
      Date.parse(map.UpdatedAt + "Z") - uploaded.getTime() >= YEAR_MS,
  },
  {
    id: "heavyweight",
    name: "GPU Killer",
    emoji: "🔥",
    rarity: "rare",
    points: 600,
    description: "Display cost of 15,000 or more",
    earned: (map) => map.DisplayCost >= 15_000,
  },
  {
    id: "twins",
    name: "Perfectly Balanced",
    emoji: "🧘",
    rarity: "legendary",
    points: 1500,
    description: "Exactly as many downloads as online records",
    earned: (map) =>
      map.DownloadCount > 0 && map.DownloadCount === map.OnlineRecordCount,
  },
]

// Judged last and in order, on the categories and badges the map already earned.
const COMBOS: ComboBadge[] = [
  {
    id: "combo",
    name: "Combo",
    emoji: "🧨",
    rarity: "epic",
    points: 1000,
    description: "Earn 6 or more other badges on one map",
    earned: ({ badgeCount }) => badgeCount >= 6,
  },
  {
    id: "maxedOut",
    name: "Maxed Out",
    emoji: "📈",
    rarity: "uncommon",
    points: 250,
    description: "Score the full 1,000 in any category",
    earned: ({ categories }) => categories.some((c) => c.points >= 1000),
  },
  {
    id: "flatline",
    name: "Flatline",
    emoji: "📉",
    rarity: "uncommon",
    points: 250,
    description: "Score 0 in 4 or more categories",
    earned: ({ categories }) =>
      categories.filter((c) => c.points === 0).length >= 4,
  },
  {
    id: "allRounder",
    name: "All-Rounder",
    emoji: "🧩",
    rarity: "epic",
    points: 1000,
    description: "Score 200 or more in at least 7 categories",
    earned: ({ categories }) =>
      categories.filter((c) => c.points >= 200).length >= 7,
  },
  {
    id: "nothingBurger",
    name: "Nothing Burger",
    emoji: "🍔",
    rarity: "uncommon",
    points: 300,
    description: "Earn no other badge at all. Have a pity burger",
    earned: ({ badgeCount }) => badgeCount === 0,
  },
]

export const BONUS_GROUPS = [
  { name: "Lucky numbers", badges: LUCKY_NUMBERS },
  { name: "Clockwork", badges: CLOCKWORK },
  { name: "Wordplay", badges: WORDPLAY },
  { name: "Calendar", badges: CALENDAR },
  { name: "Community", badges: COMMUNITY },
]

const toBadge = ({ id, name, emoji, rarity, points, description }: BadgeDef) =>
  ({ id, name, emoji, rarity, points, description }) satisfies BadgeDef

export const COMBO_BADGES = COMBOS.map(toBadge)

export function earnedBonusBadges(map: TmxMap, now: number): BadgeDef[] {
  // Some TMX names start with a byte order mark
  const name = (map.Name ?? "").replace(/﻿/g, "").trim()
  const id = String(map.MapId)
  const ctx: BonusContext = {
    now,
    id,
    digits: [...id].map(Number),
    name,
    words: name.match(/\p{L}+/gu) ?? [],
    at: map.Medals?.Author || map.Length || 0,
    wr: map.OnlineWR?.RecordTime ?? 0,
    uploaded: new Date(map.UploadedAt + "Z"),
  }
  return BONUS_GROUPS.flatMap((g) => g.badges)
    .filter((b) => b.earned(map, ctx))
    .map(toBadge)
}

export function earnedComboBadges({ categories, badgeCount }: ComboContext) {
  const earned: BadgeDef[] = []
  for (const b of COMBOS)
    if (b.earned({ categories, badgeCount: badgeCount + earned.length }))
      earned.push(toBadge(b))
  return earned
}
