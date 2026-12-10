"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CalendarClockIcon, DicesIcon, Loader2Icon } from "lucide-react"

import { utcDate } from "@/lib/daily"
import { categoryGrid, dailyShareText } from "@/lib/share"
import { ALL_BADGES, medalFor, scoreMap } from "@/lib/scoring"
import {
  collectBadges,
  dailyStreak,
  saveStats,
  statsStore,
} from "@/lib/storage"
import { stripTmFormat } from "@/lib/tm-format"
import { thumbnailUrl, type TmxMap } from "@/lib/tmx"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "@/components/ui/toaster"
import { RollResult } from "@/components/game/roll-result"
import { ShareButton } from "@/components/game/share-button"
import { SlotMachine, type SlotFrame } from "@/components/game/slot-machine"
import { toastFetchError, useStats } from "@/components/game/use-stats"

// Shared per date: the number and the decoy maps for the spin. The rolled map is per player.
interface Daily {
  date: string
  number: number
  decoys: SlotFrame[]
}

type Phase = "idle" | "spinning" | "revealing" | "revealed"

const REVEAL_STEP_MS = 650
const SPIN_FRAMES = 26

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
    <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <CalendarClockIcon className="size-4" aria-hidden="true" />
      Next daily in
      <span className="font-medium text-foreground tabular-nums">
        {h}h {m.toString().padStart(2, "0")}m {s.toString().padStart(2, "0")}s
      </span>
    </p>
  )
}

const prettyDate = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })

export function DailyPlay() {
  const stats = useStats()
  const [daily, setDaily] = useState<Daily | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [phase, setPhase] = useState<Phase>("idle")
  const [frames, setFrames] = useState<SlotFrame[]>([])
  const [rolled, setRolled] = useState<TmxMap | null>(null)
  const freshBadges = useRef<string[]>([])

  useEffect(() => {
    let cancelled = false
    // v: bump when the payload shape changes, so cached old responses aren't reused
    fetch(`/api/daily?date=${utcDate()}&v=3`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Couldn't load the daily")
        if (cancelled) return
        setDaily(data)
        // Warm the cache so the spin doesn't show empty frames
        for (const d of data.decoys as SlotFrame[]) {
          if (d.HasThumbnail) new window.Image().src = thumbnailUrl(d.MapId)
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const played = daily ? stats.daily[daily.date] : undefined
  const map = rolled ?? played?.map ?? null

  // Score as of noon UTC on the daily's date, so a revisit later shows the same points.
  const score = useMemo(
    () =>
      daily && map
        ? scoreMap(map, Date.parse(daily.date + "T12:00:00Z"))
        : null,
    [daily, map]
  )

  if (!daily) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-20 text-center text-muted-foreground">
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
              <p className="text-sm">Loading today&apos;s map…</p>
            </>
          )}
        </CardContent>
      </Card>
    )
  }

  const streak = dailyStreak(stats, daily.date)
  const bestDaily = Math.max(
    0,
    ...Object.values(stats.daily).map((d) => d.total)
  )
  // Each player gets their own random map, once per UTC day.
  const roll = async () => {
    if (statsStore.getSnapshot().daily[daily.date]) return
    let next: TmxMap
    try {
      const res = await fetch("/api/roll", { cache: "no-store" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Roll failed")
      next = data
    } catch (error) {
      toastFetchError(error)
      return
    }
    const nextScore = scoreMap(next, Date.parse(daily.date + "T12:00:00Z"))
    const pool = [...daily.decoys]
      .filter((d) => d.MapId !== next.MapId)
      .sort(() => Math.random() - 0.5)
    const spin = Array.from(
      { length: SPIN_FRAMES - 1 },
      (_, i) => pool[i % Math.max(pool.length, 1)]
    ).filter(Boolean)
    setFrames([...spin, next])

    // Save straight away so a refresh mid-animation can't reroll
    const { stats: updated, fresh } = collectBadges(
      statsStore.getSnapshot(),
      nextScore
    )
    freshBadges.current = fresh
    saveStats({
      ...updated,
      daily: {
        ...updated.daily,
        [daily.date]: { total: nextScore.total, map: next },
      },
    })
    setRolled(next)
    setPhase("spinning")
  }

  const revealed = () => {
    setPhase("revealed")
    for (const id of freshBadges.current) {
      const badge = ALL_BADGES.find((b) => b.id === id)!
      toast(`${badge.emoji} New badge: ${badge.name}`, {
        description: badge.description,
      })
    }
  }

  if (phase === "spinning") {
    return <SlotMachine frames={frames} onDone={() => setPhase("revealing")} />
  }

  if (!map || !score) {
    return (
      <Card className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_28px,var(--color-muted)_28px_30px)] opacity-60"
        />
        <CardContent className="relative flex flex-col items-center gap-6 px-6 py-14 text-center sm:py-20">
          <div className="flex flex-col items-center gap-2">
            <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium tracking-wide text-muted-foreground">
              Daily #{daily.number} · {prettyDate(daily.date)}
            </span>
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
              Today&apos;s map is waiting
            </h2>
            <p className="max-w-sm text-sm text-balance text-muted-foreground">
              One roll per day, and everyone gets their own random map. No
              restarts, so make it count.
            </p>
          </div>
          <Button size="lg" className="h-12 px-8 text-base" onClick={roll}>
            <DicesIcon className="size-5" aria-hidden="true" />
            Roll today&apos;s map
          </Button>
          {streak > 0 && (
            <p className="text-sm text-muted-foreground">
              🔥 {streak} day streak, keep it going
            </p>
          )}
        </CardContent>
      </Card>
    )
  }

  const medal = medalFor(score.total, 1)
  const showSummary = phase === "revealed" || phase === "idle"

  return (
    <div className="flex flex-col gap-6">
      {showSummary && (
        <Card
          className={cn(
            "border-primary/30",
            phase === "revealed" &&
              "animate-in duration-500 fade-in-0 zoom-in-95"
          )}
        >
          <CardContent className="flex flex-col items-center gap-5 px-6 py-8 text-center">
            <div className="flex flex-col items-center gap-1">
              <div className="text-6xl" aria-hidden="true">
                {medal?.emoji ?? "🏁"}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">
                {medal ? `${medal.name} medal` : "No medal today"}
              </h2>
              <p className="text-sm text-muted-foreground">
                Daily #{daily.number} ·{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {score.total.toLocaleString("en")}
                </span>{" "}
                points
              </p>
            </div>
            <p className="text-2xl tracking-[0.15em] sm:text-3xl">
              {categoryGrid(score)}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <ShareButton
                getText={() =>
                  dailyShareText({
                    number: daily.number,
                    score,
                    mapName: stripTmFormat(map.GbxMapName || map.Name),
                    mapId: map.MapId,
                  })
                }
              />
            </div>
            <div className="flex flex-col items-center gap-1.5 border-t pt-5 sm:w-full sm:flex-row sm:justify-center sm:gap-6">
              <Countdown />
              <p className="text-sm text-muted-foreground">
                🔥 Streak{" "}
                <span className="font-medium text-foreground">{streak}</span>
                {" · "}Best{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {bestDaily.toLocaleString("en")}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <RollResult
        map={map}
        score={score}
        stagger={phase === "revealing" ? REVEAL_STEP_MS : undefined}
        onRevealed={revealed}
      />
    </div>
  )
}
