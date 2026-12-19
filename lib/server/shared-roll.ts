import { cache } from "react"

import { scoreDaily, scoreMap, type ScoredMap } from "@/lib/scoring"
import { encodeResult, parseResult } from "@/lib/share"
import { getStore } from "@/lib/server/store"
import { fetchMapsByIds, parseMapId, type TmxMap } from "@/lib/tmx"

export interface SharedRoll {
  map: TmxMap
  score: ScoredMap
  // Only known for leaderboard rolls; guest rolls aren't stored
  player?: string
  date?: string
}

// The roll behind a shared link, or null when the link or map doesn't exist.
export const loadSharedRoll = cache(
  async (idParam: string, code: string): Promise<SharedRoll | null> => {
    const id = parseMapId(idParam)
    const shared = parseResult(code)
    if (!id || !shared) return null

    for (const { player, date, map } of getStore().getMapRolls(id)) {
      const score = scoreDaily(map, date)
      if (encodeResult(score) === code) return { map, score, player, date }
    }

    const [map] = await fetchMapsByIds([id])
    if (!map) return null
    // TMX stats change over time, so the points always come from the link
    const live = scoreMap(map)
    return {
      map,
      score: {
        ...shared,
        categories: live.categories.map((c, i) => ({
          ...c,
          points: shared.categories[i],
        })),
        badges: live.badgeTotal === shared.badgeTotal ? live.badges : [],
        categoryTotal: shared.total - shared.badgeTotal,
      },
    }
  }
)
