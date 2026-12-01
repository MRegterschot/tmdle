"use client"

import { useState } from "react"
import { PlayIcon } from "lucide-react"

import { scoreMap } from "@/lib/scoring"
import { finishRun, saveStats, statsStore } from "@/lib/storage"
import { Button } from "@/components/ui/button"
import { RunView, type Roll } from "@/components/game/run-view"
import {
  recordBadges,
  toastFetchError,
  useStats,
} from "@/components/game/use-stats"

async function fetchRoll(): Promise<Roll> {
  const res = await fetch("/api/roll", { cache: "no-store" })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? "Roll failed")
  return { map: data, score: scoreMap(data) }
}

export function FreePlay() {
  const stats = useStats()
  const [rolls, setRolls] = useState<Roll[]>([])
  const [restarts, setRestarts] = useState(1)
  const [finished, setFinished] = useState(false)
  const [newBest, setNewBest] = useState(false)

  const roll = async (replace: boolean) => {
    try {
      const next = await fetchRoll()
      setRolls((prev) =>
        replace ? [...prev.slice(0, -1), next] : [...prev, next]
      )
      if (replace) setRestarts((n) => n - 1)
      recordBadges(next.score)
    } catch (error) {
      toastFetchError(error)
    }
  }

  const finish = () => {
    const total = rolls.reduce((s, r) => s + r.score.total, 0)
    const before = statsStore.getSnapshot()
    setNewBest(total > before.best)
    saveStats(finishRun(before, total))
    setFinished(true)
  }

  const newRun = () => {
    setRolls([])
    setRestarts(1)
    setFinished(false)
  }

  return (
    <RunView
      rolls={rolls}
      restarts={restarts}
      finished={finished}
      shareTitle="TMdle Free play"
      stat={{ label: "Best", value: stats.best.toLocaleString("en") }}
      summaryNote={newBest ? "new personal best" : undefined}
      emptyText="Every roll pulls a random map from Trackmania Exchange. Old, famous, weird or brutal maps score the most."
      onRoll={() => roll(false)}
      onRestart={() => roll(true)}
      onFinish={finish}
      finishedActions={
        <Button size="lg" onClick={newRun}>
          <PlayIcon aria-hidden="true" /> New run
        </Button>
      }
    />
  )
}
