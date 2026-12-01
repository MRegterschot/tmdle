"use client"

import { useSyncExternalStore } from "react"

import { ALL_BADGES, type ScoredMap } from "@/lib/scoring"
import { collectBadges, saveStats, statsStore } from "@/lib/storage"
import { toast } from "@/components/ui/toaster"

export function useStats() {
  return useSyncExternalStore(
    statsStore.subscribe,
    statsStore.getSnapshot,
    statsStore.getServerSnapshot
  )
}

// Adds a roll's badges to the collection and toasts the new ones.
export function recordBadges(score: ScoredMap) {
  const { stats, fresh } = collectBadges(statsStore.getSnapshot(), score)
  saveStats(stats)
  for (const id of fresh) {
    const badge = ALL_BADGES.find((b) => b.id === id)!
    toast(`${badge.emoji} New badge: ${badge.name}`, {
      description: badge.description,
    })
  }
}

export function toastFetchError(error: unknown) {
  toast("Couldn't reach Trackmania Exchange", {
    description:
      error instanceof Error ? error.message : "Try again in a moment.",
  })
}
