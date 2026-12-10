"use client"

import { useSyncExternalStore } from "react"

import { statsStore } from "@/lib/storage"
import { toast } from "@/components/ui/toaster"

export function useStats() {
  return useSyncExternalStore(
    statsStore.subscribe,
    statsStore.getSnapshot,
    statsStore.getServerSnapshot
  )
}

export function toastFetchError(error: unknown) {
  toast("Couldn't roll a map", {
    description:
      error instanceof Error ? error.message : "Try again in a moment.",
  })
}
