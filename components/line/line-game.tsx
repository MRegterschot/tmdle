"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  CheckIcon,
  FlagIcon,
  Loader2Icon,
  MinusIcon,
  XIcon,
} from "lucide-react"
import { msUntilNextDaily } from "@/lib/daily"
import {
  MAX_GUESSES,
  lineShareText,
  lineThumbnailUrl,
  type LineProgress,
  type LinePuzzle,
} from "@/lib/line"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "@/components/ui/toaster"
import { ShareButton } from "@/components/game/share-button"
import { GuessInput } from "@/components/line/guess-input"
import { savedLines, saveLine } from "@/components/line/line-storage"

const LineViewer = dynamic(
  () =>
    import("@/components/line/line-viewer").then((module) => module.LineViewer),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[360px] place-items-center rounded-xl border bg-muted text-sm text-muted-foreground sm:h-[460px]">
        Loading driving line…
      </div>
    ),
  }
)

const EMPTY_PROGRESS: LineProgress = {
  results: [],
  hints: {},
  status: "playing",
  answer: null,
}

async function getProgress(
  date: string,
  guesses: string[]
): Promise<LineProgress> {
  const response = await fetch("/api/line/guess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, guesses }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? "Couldn't check your guess")
  return data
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

function recordTime(ms: number) {
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`
}

export function LineGame() {
  const [puzzle, setPuzzle] = useState<LinePuzzle | null>(null)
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
        const daily = data as LinePuzzle
        const guesses = savedLines()[daily.date]?.guesses ?? []
        const restored = guesses.length
          ? await getProgress(daily.date, guesses)
          : EMPTY_PROGRESS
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
      const next = await getProgress(puzzle.date, nextGuesses)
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
      return false
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const hints = progress.hints
  const hintSlots = [
    [
      "World record",
      hints.record === undefined ? null : recordTime(hints.record),
    ],
    ["Season", hints.season],
    ["Year", hints.year],
    ["Blurred thumbnail", hints.thumbnail ? "Unlocked" : null],
    ["Clear thumbnail", hints.thumbnail === "clear" ? "Unlocked" : null],
  ]

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">TMdle Line</h1>
            <p className="hidden text-xs text-muted-foreground md:block">
              Guess the campaign map from its driving line
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="text-sm font-medium underline underline-offset-4"
        >
          Main game
        </Link>
      </header>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {!puzzle ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-20 text-center text-muted-foreground">
            {error ? (
              <>
                <p className="text-sm">{error}</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setError(null)
                    setAttempt((value) => value + 1)
                  }}
                >
                  Try again
                </Button>
              </>
            ) : (
              <>
                <Loader2Icon
                  className="size-8 animate-spin"
                  aria-hidden="true"
                />
                <p className="text-sm">Loading today&apos;s line…</p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
              Line #{puzzle.number} · {prettyDate(puzzle.date)}
            </span>
            <p className="text-sm text-muted-foreground">
              One map for everyone. Six guesses. A new hint after each miss.
            </p>
          </div>
          <div className="space-y-3">
            <LineViewer points={puzzle.points} />
            <p className="text-center text-xs text-muted-foreground">
              Drag to rotate · Right-drag or two fingers to pan · Scroll or
              pinch to zoom
            </p>
          </div>
          {over && progress.answer && (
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
                <Countdown />
              </CardContent>
            </Card>
          )}
          {!over && (
            <GuessInput
              options={puzzle.options}
              guesses={guesses}
              disabled={pending}
              onGuess={submit}
            />
          )}
          <section className="space-y-3" aria-label="Your guesses">
            <h2 className="text-sm font-semibold">
              Guesses · {guesses.length}/{MAX_GUESSES}
            </h2>
            <ol className="space-y-2">
              {progress.results.map((result) => {
                const map = puzzle.options.find(
                  (option) => option.uid === result.uid
                )
                const Icon = result.correct
                  ? CheckIcon
                  : result.sameCampaign
                    ? MinusIcon
                    : XIcon
                return (
                  <li
                    key={result.uid}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                  >
                    <span className="font-medium">
                      {map?.name ?? result.uid}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {map?.campaign}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Icon className="size-4" aria-hidden="true" />
                      {result.correct
                        ? "Correct"
                        : result.sameCampaign
                          ? "Right season"
                          : "Wrong"}
                    </span>
                  </li>
                )
              })}
            </ol>
            {!guesses.length && (
              <p className="text-sm text-muted-foreground">
                Search for a campaign map to make your first guess.
              </p>
            )}
          </section>
          <Card>
            <CardContent className="space-y-4 py-5">
              <h2 className="font-semibold">Hints</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                {hintSlots.map(([label, value], index) => (
                  <div key={label} className="rounded-lg bg-muted/50 p-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-sm font-medium">
                      {value ??
                        `Locked · after ${index + 1} ${index === 0 ? "miss" : "misses"}`}
                    </dd>
                  </div>
                ))}
              </dl>
              {hints.thumbnail && (
                <div className="mx-auto w-full max-w-sm overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lineThumbnailUrl(puzzle.date, guesses)}
                    alt={`${hints.thumbnail === "blurred" ? "Blurred" : "Clear"} thumbnail of today's map`}
                    className="aspect-square w-full object-cover"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
