"use client"

import { useEffect, useMemo, useState } from "react"
import { CalendarClockIcon, Loader2Icon } from "lucide-react"

import { DAILY_MAP_COUNT, utcDate } from "@/lib/daily"
import { ROLLS_PER_RUN, scoreMap } from "@/lib/scoring"
import {
  NEW_DAILY,
  dailyStreak,
  finishRun,
  nextDailyIndex,
  saveStats,
  statsStore,
  type DailyProgress,
} from "@/lib/storage"
import type { TmxMap } from "@/lib/tmx"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { RunView } from "@/components/game/run-view"
import {
  recordBadges,
  toastFetchError,
  useStats,
} from "@/components/game/use-stats"

interface Daily {
  date: string
  number: number
  maps: TmxMap[]
}

function msUntilNextDaily() {
  const now = new Date()
  return (
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) -
    now.getTime()
  )
}

function Countdown() {
  const [ms, setMs] = useState(msUntilNextDaily)
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextDaily()), 1000)
    return () => clearInterval(id)
  }, [])
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const s = Math.floor((ms % 60_000) / 1000)
  return (
    <span className="inline-flex h-10 items-center gap-2 px-2 text-sm text-muted-foreground">
      <CalendarClockIcon className="size-4" aria-hidden="true" />
      Next daily in{" "}
      <span className="font-medium text-foreground tabular-nums">
        {h}h {m.toString().padStart(2, "0")}m {s.toString().padStart(2, "0")}s
      </span>
    </span>
  )
}

export function DailyPlay() {
  const stats = useStats()
  const [daily, setDaily] = useState<Daily | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/daily?date=${utcDate()}`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Couldn't load the daily")
        if (!cancelled) setDaily(data)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  // Score as of noon UTC on the daily's date, so everyone gets identical points.
  const scores = useMemo(() => {
    if (!daily) return []
    const now = Date.parse(daily.date + "T12:00:00Z")
    return daily.maps.map((m) => scoreMap(m, now))
  }, [daily])

  if (!daily) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
          {error ? (
            <>
              <p className="text-sm">{error}</p>
              <Button
                variant="outline"
                onClick={() => {
                  setError(null)
                  setAttempt((n) => n + 1)
                }}
              >
                Try again
              </Button>
            </>
          ) : (
            <>
              <Loader2Icon className="size-8 animate-spin" aria-hidden="true" />
              <p className="text-sm">Loading today&apos;s maps…</p>
            </>
          )}
        </CardContent>
      </Card>
    )
  }

  const progress = stats.daily[daily.date] ?? NEW_DAILY
  const rolls = progress.slots.map((i) => ({
    map: daily.maps[i],
    score: scores[i],
  }))

  const save = (next: DailyProgress) => {
    const current = statsStore.getSnapshot()
    saveStats({ ...current, daily: { ...current.daily, [daily.date]: next } })
  }

  // Takes the next map in today's fixed sequence, as a new roll or a restart.
  const take = (replace: boolean) => {
    const index = nextDailyIndex(progress)
    if (index >= DAILY_MAP_COUNT || !daily.maps[index]) {
      toastFetchError(new Error("No maps left in today's daily"))
      return
    }
    save({
      ...progress,
      slots: replace
        ? [...progress.slots.slice(0, -1), index]
        : [...progress.slots, index],
      restarts: replace ? progress.restarts - 1 : progress.restarts,
    })
    recordBadges(scores[index])
  }

  const finish = () => {
    const total = rolls.reduce((s, r) => s + r.score.total, 0)
    save({ ...progress, finished: true })
    saveStats(finishRun(statsStore.getSnapshot(), total))
  }

  const streak = dailyStreak(stats, daily.date)

  return (
    <RunView
      rolls={rolls}
      restarts={progress.restarts}
      finished={progress.finished}
      shareTitle={`TMdle Daily #${daily.number}`}
      stat={{
        label: `Daily #${daily.number} · Streak`,
        value: `${streak} 🔥`,
      }}
      summaryNote={`Daily #${daily.number}`}
      emptyText={`Everyone gets the same ${ROLLS_PER_RUN} maps today, plus the same spare for a restart. One attempt per day.`}
      onRoll={() => take(false)}
      onRestart={() => take(true)}
      onFinish={finish}
      finishedActions={<Countdown />}
    />
  )
}
