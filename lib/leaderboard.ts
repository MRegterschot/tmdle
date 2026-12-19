import type { TmxMap } from "@/lib/tmx"

export const BOARDS = ["today", "all"] as const
export type Board = (typeof BOARDS)[number]

export interface LeaderboardEntry {
  rank: number
  name: string
  // Daily score on "today", sum of all daily scores on "all"
  score: number
  days: number
  // The rolled map on "today", the player's best map on "all"
  mapId: number
  mapName: string
  // Page of that map's roll, the same link the player can share
  rollPath: string
  isMe: boolean
}

// Response of GET /api/leaderboard?board=today|all
export interface Leaderboard {
  entries: LeaderboardEntry[]
  // The signed-in player's own row, also when it's outside the top entries
  me: LeaderboardEntry | null
  players: number
}

// Response of GET /api/me
export interface Account {
  user: { name: string } | null
  today: DailyRoll | null
}

export interface DailyRoll {
  date: string
  total: number
  map: TmxMap
}
