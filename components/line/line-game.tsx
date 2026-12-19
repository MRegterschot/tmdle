"use client"

import { useEffect, useRef, useState } from "react"
import { msUntilNextDaily } from "@/lib/daily"
import {
  MAX_GUESSES,
  lineShareText,
  type LineDaily,
  type LineProgress,
} from "@/lib/line"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "@/components/ui/toaster"
import { AccountButton } from "@/components/game/account-button"
import { ShareButton } from "@/components/game/share-button"
import { useAccount } from "@/components/game/use-account"
import { LineBoard } from "@/components/line/line-board"
import { LineLeaderboardDialog } from "@/components/line/line-leaderboard-dialog"
import {
  removeLine,
  savedLines,
  saveLine,
} from "@/components/line/line-storage"

const EMPTY_PROGRESS: LineProgress = {
  results: [],
  hints: {},
  status: "playing",
  answer: null,
}

async function getProgress(
  date: string,
  guesses: string[],
  ranked: boolean
): Promise<LineProgress> {
  const response = await fetch("/api/line/guess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, guesses, ranked }),
  })
  const data = await response.json()
  if (!response.ok)
    throw new Error(data.error ?? "Couldn't check your guess", {
      cause: response.status,
    })
  return data
}

// This browser keeps guest games, the server keeps an account's. Signing in takes today's
// guest game along, unless the account already has one.
async function restoreProgress(daily: LineDaily): Promise<LineProgress> {
  const { date, ranked, progress } = daily
  const guesses = savedLines()[date]?.guesses ?? []
  const restored =
    progress ??
    (guesses.length ? await getProgress(date, guesses, ranked) : EMPTY_PROGRESS)
  if (ranked && guesses.length) removeLine(date)
  return restored
}

function RankedNote({ ranked, over }: { ranked: boolean; over: boolean }) {
  return (
    <p className="text-center text-xs text-muted-foreground">
      {ranked ? (
        over ? (
          "This game counts for the leaderboard."
        ) : (
          "Your guesses are saved to your account and count for the leaderboard."
        )
      ) : (
        <>
          <a
            href="/api/auth/login?from=/line"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Sign in with Trackmania
          </a>{" "}
          to put this game on the leaderboard. Guest games don&apos;t count.
        </>
      )}
    </p>
  )
}

function Countdown() {
  const [ms, setMs] = useState(() => msUntilNextDaily())
  useEffect(() => {
    const timer = setInterval(() => setMs(msUntilNextDaily()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <p className="text-sm text-muted-foreground">
      Next puzzle in{" "}
      <span className="font-medium text-foreground tabular-nums">
        {Math.floor(ms / 3600000)}h{" "}
        {String(Math.floor(ms / 60000) % 60).padStart(2, "0")}m{" "}
        {String(Math.floor(ms / 1000) % 60).padStart(2, "0")}s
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

export function LineGame() {
  const account = useAccount()
  const [puzzle, setPuzzle] = useState<LineDaily | null>(null)
  const [progress, setProgress] = useState<LineProgress>(EMPTY_PROGRESS)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState(false)
  const [announcement, setAnnouncement] = useState("")
  const submitting = useRef(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const response = await fetch("/api/line")
        const data = await response.json()
        if (!response.ok)
          throw new Error(data.error ?? "Couldn't load today's line")
        const daily = data as LineDaily
        const restored = await restoreProgress(daily)
        if (cancelled) return
        setProgress(restored)
        setPuzzle(daily)
      } catch (error) {
        if (!cancelled)
          setError(
            error instanceof Error
              ? error.message
              : "Couldn't load today's line"
          )
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [attempt])

  const guesses = progress.results.map((result) => result.uid)
  const over = progress.status !== "playing"
  const submit = async (uid: string) => {
    if (
      !puzzle ||
      over ||
      submitting.current ||
      guesses.includes(uid) ||
      guesses.length >= MAX_GUESSES
    )
      return false
    submitting.current = true
    setPending(true)
    try {
      const nextGuesses = [...guesses, uid]
      const next = await getProgress(puzzle.date, nextGuesses, puzzle.ranked)
      if (!puzzle.ranked)
        saveLine(puzzle.date, { guesses: nextGuesses, status: next.status })
      setProgress(next)
      const result = next.results.at(-1)
      setAnnouncement(
        `Guess ${next.results.length}: ${result?.correct ? "Correct!" : result?.sameCampaign ? "Right season." : "Wrong map."}`
      )
      return true
    } catch (error) {
      toast("Couldn't check your guess", {
        description:
          error instanceof Error ? error.message : "Try again in a moment.",
      })
      // Another tab played on, or this one was left open past midnight
      if (error instanceof Error && error.cause === 409) {
        setPuzzle(null)
        setAttempt((value) => value + 1)
      }
      return false
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <LineBoard
      mode="daily"
      puzzle={puzzle}
      progress={progress}
      error={error}
      pending={pending}
      announcement={announcement}
      badge={
        puzzle ? `Line #${puzzle.number} · ${prettyDate(puzzle.date)}` : ""
      }
      actions={
        <>
          <LineLeaderboardDialog signedIn={!!account?.user} />
          <AccountButton account={account} from="/line" />
        </>
      }
      playingActions={
        puzzle && <RankedNote ranked={puzzle.ranked} over={false} />
      }
      description="One map for everyone. Six guesses. A new hint after each miss."
      loadingText="Loading today's line…"
      lineRef={{ date: puzzle?.date ?? "" }}
      onRetry={() => {
        setError(null)
        setAttempt((value) => value + 1)
      }}
      onGuess={submit}
      result={
        over && progress.answer && puzzle ? (
          <Card className="border-primary/30">
            <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
              <h2 className="text-2xl font-bold">
                {progress.status === "won"
                  ? "You found the line!"
                  : "Today's map revealed"}
              </h2>
              <p className="text-lg font-semibold">
                {progress.answer.name}
                <span className="mt-1 block text-sm font-normal text-muted-foreground">
                  {progress.answer.campaign}
                </span>
              </p>
              <ShareButton
                getText={() => lineShareText(puzzle.number, progress)}
              />
              <RankedNote ranked={puzzle.ranked} over />
              <Countdown />
            </CardContent>
          </Card>
        ) : null
      }
    />
  )
}
