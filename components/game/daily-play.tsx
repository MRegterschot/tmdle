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
import { ShareButtons } from "@/components/game/share-buttons"
import { SlotMachine, type SlotFrame } from "@/components/game/slot-machine"
import { toastFetchError, useStats } from "@/components/game/use-stats"

interface Daily {
  date: string
  number: number
  map: TmxMap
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
  const freshBadges = useRef<string[]>([])

  useEffect(() => {
    let cancelled = false
    // v: bump when the payload shape changes, so cached old responses aren't reused
    fetch(`/api/daily?date=${utcDate()}&v=2`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Couldn't load the daily")
        if (cancelled) return
        setDaily(data)
        // Warm the cache so the spin doesn't show empty frames
        for (const d of data.decoys as SlotFrame[]) {
          if (d.HasThumbnail) new window.Image().src = thumbnailUrl(d.MapId)
        }
        new window.Image().src = thumbnailUrl(data.map.MapId)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  // Score as of noon UTC on the daily's date, so everyone gets identical points.
  const score = useMemo(
    () =>
      daily ? scoreMap(daily.map, Date.parse(daily.date + "T12:00:00Z")) : null,
    [daily]
  )

  if (!daily || !score) {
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

  const played = stats.daily[daily.date]
  const streak = dailyStreak(stats, daily.date)
  const bestDaily = Math.max(
    0,
    ...Object.values(stats.daily).map((d) => d.total)
  )
  const medal = medalFor(score.total, 1)

  const roll = () => {
    if (!daily.decoys.length) toastFetchError(new Error("No decoys loaded"))
    const pool = [...daily.decoys].sort(() => Math.random() - 0.5)
    const spin = Array.from(
      { length: SPIN_FRAMES - 1 },
      (_, i) => pool[i % Math.max(pool.length, 1)]
    ).filter(Boolean)
    setFrames([...spin, daily.map])

    // Save straight away so a refresh mid-animation can't lose the result
    const { stats: next, fresh } = collectBadges(
      statsStore.getSnapshot(),
      score
    )
    freshBadges.current = fresh
    saveStats({
      ...next,
      daily: { ...next.daily, [daily.date]: { total: score.total } },
    })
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

  if (phase === "idle" && !played) {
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
              One roll. The same map for everyone. No restarts, so make it
              count.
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

  const showSummary = phase === "revealed" || (phase === "idle" && played)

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
              <ShareButtons
                getText={(discord) =>
                  dailyShareText({
                    number: daily.number,
                    score,
                    mapName: stripTmFormat(
                      daily.map.GbxMapName || daily.map.Name
                    ),
                    discord,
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
        map={daily.map}
        score={score}
        stagger={phase === "revealing" ? REVEAL_STEP_MS : undefined}
        onRevealed={revealed}
      />
    </div>
  )
}
