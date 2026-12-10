"use client"

import { useEffect, useState } from "react"

import type { Account, DailyRoll } from "@/lib/leaderboard"
import { scoreDaily } from "@/lib/scoring"
import { collectBadges, saveStats, statsStore } from "@/lib/storage"
import { toast } from "@/components/ui/toaster"

const GUEST: Account = { user: null, today: null }

// Saves a daily roll to this browser's history; returns the newly found badges.
export function recordDaily({ date, total, map }: DailyRoll) {
  const before = statsStore.getSnapshot()
  if (before.daily[date]?.map.MapId === map.MapId) return []
  const { stats, fresh } = collectBadges(before, scoreDaily(map, date))
  saveStats({ ...stats, daily: { ...stats.daily, [date]: { total, map } } })
  return fresh
}

// Null while loading. Falls back to a guest if the account can't be loaded.
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Account>) : GUEST))
      .catch(() => GUEST)
      .then((loaded) => {
        if (cancelled) return
        // Rolled on another device today
        if (loaded.today) recordDaily(loaded.today)
        setAccount(loaded)
      })
    if (new URLSearchParams(window.location.search).has("login")) {
      window.history.replaceState(null, "", window.location.pathname)
      toast("Couldn't sign you in", {
        description: "Trackmania didn't confirm the login. Try again.",
      })
    }
    return () => {
      cancelled = true
    }
  }, [])

  return account
}

export async function signOut() {
  const res = await fetch("/api/auth/logout", { method: "POST" }).catch(
    () => null
  )
  if (res?.ok) window.location.reload()
  else toast("Couldn't sign you out", { description: "Try again in a moment." })
}
