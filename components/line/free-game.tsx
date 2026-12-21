"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import {
  CATEGORY_INFO,
  LINE_CATEGORIES,
  MAX_GUESSES,
  sameCampaignLabel,
  type LineCategory,
  type LineProgress,
  type LineRound,
} from "@/lib/line"
import { LineBoard } from "@/components/line/line-board"
import {
  freeStore,
  saveCategory,
  saveStats,
} from "@/components/line/free-storage"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { toast } from "@/components/ui/toaster"

const EMPTY: LineProgress = {
  results: [],
  hints: {},
  status: "playing",
  answer: null,
}

export function FreeGame() {
  const saved = useSyncExternalStore(
    freeStore.subscribe,
    freeStore.getSnapshot,
    freeStore.getServerSnapshot
  )
  const category = saved.category
  const stats = saved.stats[category]
  const [round, setRound] = useState<LineRound | null>(null)
  const [progress, setProgress] = useState<LineProgress>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [gaveUp, setGaveUp] = useState(false)
  const [announcement, setAnnouncement] = useState("")
  const [attempt, setAttempt] = useState(0)
  const busy = useRef(false)
  const loading = useRef(false)
  const generation = useRef(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const counted = useRef(false)
  const initialRequest = useRef<Promise<LineRound> | null>(null)

  useEffect(() => {
    let cancelled = false
    const current = ++generation.current
    const { category, stats } = freeStore.getSnapshot()
    // Reuse the request during StrictMode's effect replay.
    initialRequest.current ??= fetch("/api/line/free", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, seen: stats[category].seen }),
    }).then(async (response) => {
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? "Couldn't load a map")
      return data as LineRound
    })
    loading.current = true
    initialRequest.current
      .then((next) => {
        if (cancelled || current !== generation.current) return
        setRound(next)
        loading.current = false
      })
      .catch((cause) => {
        if (cancelled || current !== generation.current) return
        setError(cause instanceof Error ? cause.message : "Couldn't load a map")
        loading.current = false
      })
    return () => {
      cancelled = true
      generation.current = current + 1
    }
  }, [attempt])

  const startRound = () => {
    loading.current = true
    busy.current = false
    setPending(false)
    generation.current++
    initialRequest.current = null
    counted.current = false
    setRound(null)
    setProgress(EMPTY)
    setGaveUp(false)
    setError(null)
    setAnnouncement("Loading a new map. This may take a few seconds.")
    setAttempt((value) => value + 1)
  }

  const nextMap = () => {
    if (loading.current || busy.current) return
    startRound()
    // The button that was pressed is about to disappear
    titleRef.current?.focus()
  }

  const switchCategory = (next: LineCategory) => {
    if (next === category) return
    saveCategory(next)
    startRound()
  }

  const submit = async (uid?: string) => {
    if (!round || busy.current || progress.status !== "playing") return false
    const guesses = progress.results.map((result) => result.uid)
    if (uid && (guesses.includes(uid) || guesses.length >= MAX_GUESSES))
      return false
    busy.current = true
    setPending(true)
    const current = generation.current
    try {
      const response = await fetch("/api/line/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: round.id,
          guesses: uid ? [...guesses, uid] : guesses,
          ...(!uid && { gaveUp: true }),
        }),
      })
      const data = await response.json()
      if (!response.ok)
        throw new Error(data.error ?? "Couldn't check your guess")
      if (current !== generation.current) return false
      const next = data as LineProgress
      setProgress(next)
      if (!uid) setGaveUp(true)
      const last = next.results.at(-1)
      setAnnouncement(
        next.status === "playing"
          ? `Guess ${next.results.length}: ${last?.sameCampaign ? `Right ${sameCampaignLabel(category)}.` : "Wrong map."}`
          : `${next.status === "won" ? "You found it!" : "The map was"} ${next.answer?.name}, ${next.answer?.campaign}`
      )
      if (next.status !== "playing" && next.answer && !counted.current) {
        counted.current = true
        const seen = [...new Set([...stats.seen, next.answer.uid])]
        const left = round.options.filter((m) => !seen.includes(m.uid)).length
        // Today's daily is a seasonal map that is never served here
        const done = left <= (category === "seasonal" ? 1 : 0)
        saveStats(category, {
          seen: done ? [] : seen,
          played: stats.played + 1,
          won: stats.won + Number(next.status === "won"),
        })
      }
      return true
    } catch (cause) {
      if (current === generation.current)
        toast("Couldn't check your guess", {
          description:
            cause instanceof Error ? cause.message : "Try again in a moment.",
        })
      return false
    } finally {
      if (current === generation.current) {
        busy.current = false
        setPending(false)
      }
    }
  }

  return (
    <LineBoard
      mode="free"
      category={category}
      toolbar={
        <div className="flex justify-center">
          <SegmentedControl
            aria-label="Map category"
            className="flex-wrap justify-center"
            value={category}
            onValueChange={(value) => {
              if (value) switchCategory(value as LineCategory)
            }}
          >
            {LINE_CATEGORIES.map((c) => (
              <SegmentedControlItem key={c} value={c}>
                {CATEGORY_INFO[c].label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      }
      puzzle={round}
      progress={progress}
      error={error}
      pending={pending}
      announcement={announcement}
      badge={`Solved ${stats.won} of ${stats.played}`}
      description="Endless maps. Six guesses. A new hint after each miss."
      loadingText="Finding a driving line… New maps can take a few seconds."
      lineRef={{ id: round?.id ?? "" }}
      gaveUp={gaveUp}
      onRetry={nextMap}
      onGuess={submit}
      titleRef={titleRef}
      playingActions={
        <div className="flex justify-start pt-2">
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() => void submit()}
          >
            Give up
          </Button>
        </div>
      }
      result={
        progress.status !== "playing" && progress.answer ? (
          <Card className="border-primary/30">
            <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
              <h2 className="text-2xl font-bold">
                {progress.status === "won" ? "You found it!" : "The map was…"}
              </h2>
              <p className="text-lg font-semibold">
                {progress.answer.name}
                <span className="mt-1 block text-sm font-normal text-muted-foreground">
                  {progress.answer.campaign}
                </span>
              </p>
              {progress.status === "won" && (
                <p className="text-sm text-muted-foreground">
                  {progress.results.length} of {MAX_GUESSES} guesses used
                </p>
              )}
              <Button onClick={nextMap}>Next map</Button>
            </CardContent>
          </Card>
        ) : null
      }
    />
  )
}
