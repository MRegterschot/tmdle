"use client"

import { useState, useSyncExternalStore } from "react"
import {
  DicesIcon,
  RotateCcwIcon,
  ShareIcon,
  FlagIcon,
  PlayIcon,
} from "lucide-react"

import {
  ALL_BADGES,
  ROLLS_PER_RUN,
  medalFor,
  scoreMap,
  type ScoredMap,
} from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"
import { collectBadges, finishRun, saveStats, statsStore } from "@/lib/storage"
import { stripTmFormat } from "@/lib/tm-format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/components/ui/toaster"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { RollResult } from "@/components/game/roll-result"
import {
  CollectionDialog,
  HowToPlayDialog,
} from "@/components/game/info-dialogs"

interface Roll {
  map: TmxMap
  score: ScoredMap
}

// Share-grid square per roll, by per-map score.
function square(total: number) {
  if (total >= 380) return "🟧"
  if (total >= 300) return "🟪"
  if (total >= 240) return "🟦"
  if (total >= 180) return "🟩"
  return "⬜"
}

async function fetchRoll(): Promise<Roll> {
  const res = await fetch("/api/roll", { cache: "no-store" })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? "Roll failed")
  return { map: data, score: scoreMap(data) }
}

export function Game() {
  const [rolls, setRolls] = useState<Roll[]>([])
  const [restarts, setRestarts] = useState(1)
  const [finished, setFinished] = useState(false)
  const stats = useSyncExternalStore(
    statsStore.subscribe,
    statsStore.getSnapshot,
    statsStore.getServerSnapshot
  )

  const current = rolls.at(-1)
  const runTotal = rolls.reduce((s, r) => s + r.score.total, 0)
  const isLastRoll = rolls.length === ROLLS_PER_RUN

  const record = (roll: Roll) => {
    const { stats: next, fresh } = collectBadges(
      statsStore.getSnapshot(),
      roll.score
    )
    saveStats(next)
    for (const id of fresh) {
      const badge = ALL_BADGES.find((b) => b.id === id)!
      toast(`${badge.emoji} New badge: ${badge.name}`, {
        description: badge.description,
      })
    }
  }

  const roll = async (replace: boolean) => {
    try {
      const next = await fetchRoll()
      setRolls((prev) =>
        replace ? [...prev.slice(0, -1), next] : [...prev, next]
      )
      if (replace) setRestarts((n) => n - 1)
      record(next)
    } catch (error) {
      toast("Couldn't reach Trackmania Exchange", {
        description:
          error instanceof Error ? error.message : "Try again in a moment.",
      })
    }
  }

  const finish = () => {
    const next = finishRun(statsStore.getSnapshot(), runTotal)
    saveStats(next)
    setFinished(true)
  }

  const newRun = () => {
    setRolls([])
    setRestarts(1)
    setFinished(false)
  }

  const share = async () => {
    const medal = medalFor(runTotal)
    const badgeCount = rolls.reduce((s, r) => s + r.score.badges.length, 0)
    const text = [
      `TMdle 🏁 ${runTotal.toLocaleString("en")} pts ${medal ? `${medal.emoji} ${medal.name}` : ""}`.trim(),
      rolls.map((r) => square(r.score.total)).join(""),
      `${badgeCount} badge${badgeCount === 1 ? "" : "s"}`,
    ].join("\n")
    try {
      await navigator.clipboard.writeText(text)
      toast("Copied to clipboard", { description: text })
    } catch {
      toast("Couldn't copy", { description: text })
    }
  }

  const medal = medalFor(runTotal)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">TMdle</h1>
            <p className="text-xs text-muted-foreground">
              Roll random Trackmania maps for points
            </p>
          </div>
        </div>
        <nav className="ml-auto flex items-center gap-1">
          <HowToPlayDialog />
          <CollectionDialog stats={stats} />
        </nav>
      </header>

      <section aria-label="Run progress" className="flex flex-col gap-3">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: ROLLS_PER_RUN }, (_, i) => {
            const r = rolls[i]
            return (
              <Tooltip key={i}>
                <TooltipTrigger
                  render={<button type="button" />}
                  aria-label={`Roll ${i + 1}: ${r ? `${r.score.total} points` : "not rolled"}`}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center rounded-lg border text-sm transition-colors",
                    r ? "bg-card" : "border-dashed text-muted-foreground",
                    i === rolls.length - 1 && !finished && "ring-2 ring-primary"
                  )}
                >
                  <span className="text-xs text-muted-foreground">
                    Roll {i + 1}
                  </span>
                  <span className="font-bold tabular-nums">
                    {r ? r.score.total : "–"}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  {r
                    ? stripTmFormat(r.map.GbxMapName || r.map.Name)
                    : "Not rolled yet"}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Run total{" "}
            <strong className="text-foreground tabular-nums">
              {runTotal.toLocaleString("en")}
            </strong>
            {medal && (
              <span className="ml-2">
                {medal.emoji} {medal.name}
              </span>
            )}
          </span>
          <span className="text-muted-foreground">
            Best{" "}
            <strong className="text-foreground tabular-nums">
              {stats.best.toLocaleString("en")}
            </strong>
          </span>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {finished ? (
          <>
            <Button size="lg" onClick={newRun}>
              <PlayIcon aria-hidden="true" /> New run
            </Button>
            <Button size="lg" variant="outline" onClick={share}>
              <ShareIcon aria-hidden="true" /> Share
            </Button>
          </>
        ) : isLastRoll ? (
          <Button size="lg" onClick={finish}>
            <FlagIcon aria-hidden="true" /> Finish run
          </Button>
        ) : (
          <Button size="lg" onClick={() => roll(false)}>
            <DicesIcon aria-hidden="true" />
            {rolls.length === 0
              ? "Roll your first map"
              : `Roll map ${rolls.length + 1}`}
          </Button>
        )}
        {current && !finished && (
          <Button
            size="lg"
            variant="outline"
            disabled={restarts === 0}
            onClick={() => roll(true)}
          >
            <RotateCcwIcon aria-hidden="true" /> Restart ({restarts} left)
          </Button>
        )}
      </div>

      {finished && (
        <Card className="animate-in border-primary/40 text-center fade-in-0 zoom-in-95">
          <CardHeader>
            <div className="text-5xl" aria-hidden="true">
              {medal?.emoji ?? "🏁"}
            </div>
            <CardTitle className="text-2xl">
              {medal ? `${medal.name} medal!` : "No medal this time"}
            </CardTitle>
            <CardDescription>
              {runTotal.toLocaleString("en")} points over {ROLLS_PER_RUN} maps
              {runTotal >= stats.best && runTotal > 0
                ? " · new personal best"
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-3xl tracking-widest">
            {rolls.map((r) => square(r.score.total)).join("")}
          </CardContent>
        </Card>
      )}

      {current ? (
        <RollResult key={`${current.map.MapId}-${rolls.length}`} {...current} />
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-2 py-16 text-center text-muted-foreground">
            <DicesIcon className="size-10" aria-hidden="true" />
            <p className="max-w-sm text-sm">
              Every roll pulls a random map from Trackmania Exchange. Old,
              famous, weird or brutal maps score the most.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
