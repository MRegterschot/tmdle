"use client"

import { DicesIcon, FlagIcon, RotateCcwIcon } from "lucide-react"

import { ROLLS_PER_RUN, medalFor, type ScoredMap } from "@/lib/scoring"
import type { TmxMap } from "@/lib/tmx"
import { shareText, square } from "@/lib/share"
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { RollResult } from "@/components/game/roll-result"
import { ShareButton } from "@/components/game/share-button"

export interface Roll {
  map: TmxMap
  score: ScoredMap
}

interface RunViewProps {
  rolls: Roll[]
  restarts: number
  finished: boolean
  shareTitle: string
  stat: { label: string; value: React.ReactNode }
  summaryNote?: string
  emptyText: string
  onRoll: () => Promise<void> | void
  onRestart: () => Promise<void> | void
  onFinish: () => void
  // Extra actions shown after the run, like "New run"
  finishedActions?: React.ReactNode
}

// Shared layout for free play and daily runs: progress slots, actions, summary and the current map.
export function RunView({
  rolls,
  restarts,
  finished,
  shareTitle,
  stat,
  summaryNote,
  emptyText,
  onRoll,
  onRestart,
  onFinish,
  finishedActions,
}: RunViewProps) {
  const current = rolls.at(-1)
  const runTotal = rolls.reduce((s, r) => s + r.score.total, 0)
  const medal = medalFor(runTotal)

  return (
    <>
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
                    {r ? r.score.total.toLocaleString("en") : "–"}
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
            {stat.label}{" "}
            <strong className="text-foreground tabular-nums">
              {stat.value}
            </strong>
          </span>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {finished ? (
          <>
            {finishedActions}
            <ShareButton
              getText={() =>
                shareText(
                  shareTitle,
                  rolls.map((r) => r.score),
                  // The embed shows the best map of the run
                  rolls.reduce((a, b) =>
                    b.score.total > a.score.total ? b : a
                  ).map.MapId
                )
              }
            />
          </>
        ) : rolls.length === ROLLS_PER_RUN ? (
          <Button size="lg" onClick={onFinish}>
            <FlagIcon aria-hidden="true" /> Finish run
          </Button>
        ) : (
          <Button size="lg" onClick={onRoll}>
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
            onClick={onRestart}
          >
            <RotateCcwIcon aria-hidden="true" /> Restart ({restarts} left)
          </Button>
        )}
      </div>

      {finished && (
        <Card className="animate-in border-primary/40 text-center fade-in-0 zoom-in-95">
          <CardHeader className="items-center gap-2 pb-2">
            <div className="text-5xl" aria-hidden="true">
              {medal?.emoji ?? "🏁"}
            </div>
            <CardTitle className="text-2xl">
              {medal ? `${medal.name} medal!` : "No medal this time"}
            </CardTitle>
            <CardDescription>
              {runTotal.toLocaleString("en")} points over {ROLLS_PER_RUN} maps
              {summaryNote ? ` · ${summaryNote}` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-3 pb-7 text-3xl tracking-widest">
            {rolls.map((r) => square(r.score.total)).join("")}
          </CardContent>
        </Card>
      )}

      {current ? (
        <RollResult
          key={`${current.map.MapId}-${rolls.length}`}
          {...current}
          stagger={120}
        />
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-20 text-center text-muted-foreground">
            <DicesIcon className="size-10" aria-hidden="true" />
            <p className="max-w-sm text-sm">{emptyText}</p>
          </CardContent>
        </Card>
      )}
    </>
  )
}
