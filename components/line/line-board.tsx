"use client"

import type { ReactNode, Ref } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  CheckIcon,
  FlagIcon,
  Loader2Icon,
  MinusIcon,
  XIcon,
} from "lucide-react"
import {
  MAX_GUESSES,
  lineThumbnailUrl,
  type LineCategory,
  type LineProgress,
  type LineRound,
  type LineRef,
} from "@/lib/line"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { GuessInput } from "@/components/line/guess-input"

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

function recordTime(ms: number) {
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`
}

export function LineBoard({
  puzzle,
  progress,
  error,
  pending,
  announcement,
  mode,
  badge,
  description,
  loadingText,
  lineRef,
  category = "seasonal",
  actions,
  toolbar,
  gaveUp = false,
  onRetry,
  onGuess,
  result,
  playingActions,
  titleRef,
}: {
  puzzle: Pick<LineRound, "points" | "options"> | null
  progress: LineProgress
  error: string | null
  pending: boolean
  announcement: string
  mode: "daily" | "free"
  badge: ReactNode
  description: string
  loadingText: string
  lineRef: LineRef
  category?: LineCategory
  actions?: ReactNode
  toolbar?: ReactNode
  gaveUp?: boolean
  onRetry: () => void
  onGuess: (uid: string) => Promise<boolean>
  result?: ReactNode
  playingActions?: ReactNode
  titleRef?: Ref<HTMLHeadingElement>
}) {
  const guesses = progress.results.map((result) => result.uid)
  const over = progress.status !== "playing"
  const hints = progress.hints
  const isEmc = category === "emc"
  const hintSlots: [
    label: string,
    value: string | null | undefined,
    misses: number,
  ][] = [
    [
      "World record",
      hints.record === undefined ? null : recordTime(hints.record),
      1,
    ],
    ["Season", hints.season, isEmc ? 3 : 2],
    ["Year", hints.year, isEmc ? 2 : 3],
    ["Blurred thumbnail", hints.thumbnail ? "Unlocked" : null, 4],
    ["Clear thumbnail", hints.thumbnail === "clear" ? "Unlocked" : null, 5],
  ]
  if (isEmc) hintSlots.splice(3, 0, ["First letter", hints.initial, 4])
  hintSlots.sort((a, b) => a[2] - b[2])

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1
              tabIndex={-1}
              ref={titleRef}
              className="text-xl font-black tracking-tight"
            >
              TMdle Line
            </h1>
            <p className="hidden text-xs text-muted-foreground md:block">
              Guess the map from its driving line
            </p>
          </div>
        </div>
        <nav
          aria-label="Line modes"
          className="flex flex-wrap items-center gap-1 text-xs sm:text-sm"
        >
          {[
            ["Daily", "/line"],
            ["Freeplay", "/line/free"],
            ["Main game", "/"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                href === (mode === "daily" ? "/line" : "/line/free")
                  ? "page"
                  : undefined
              }
              className="rounded-md px-2 py-1 font-medium underline-offset-4 hover:underline aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        {actions && (
          <div className="ml-auto flex items-center gap-1 sm:ml-0">
            {actions}
          </div>
        )}
      </header>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {toolbar}
      {!puzzle ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-20 text-center text-muted-foreground">
            {error ? (
              <>
                <p className="text-sm">{error}</p>
                <Button variant="outline" onClick={onRetry}>
                  Try again
                </Button>
              </>
            ) : (
              <>
                <Loader2Icon
                  className="size-8 animate-spin"
                  aria-hidden="true"
                />
                <p className="text-sm">{loadingText}</p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
              {badge}
            </span>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          <div className="space-y-3">
            <LineViewer points={puzzle.points} />
            <p className="text-center text-xs text-muted-foreground">
              Drag to rotate · Right-drag or two fingers to pan · Scroll or
              pinch to zoom
            </p>
          </div>
          {result}
          {!over && (
            <GuessInput
              options={puzzle.options}
              guesses={guesses}
              disabled={pending}
              onGuess={onGuess}
            />
          )}
          {!over && playingActions}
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
            {!guesses.length && !over && (
              <p className="text-sm text-muted-foreground">
                Search for a map to make your first guess.
              </p>
            )}
          </section>
          <Card>
            <CardContent className="space-y-4 py-5">
              <h2 className="font-semibold">Hints</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                {hintSlots.map(([label, value, misses]) => (
                  <div key={label} className="rounded-lg bg-muted/50 p-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-sm font-medium">
                      {value ??
                        `Locked · after ${misses} ${misses === 1 ? "miss" : "misses"}`}
                    </dd>
                  </div>
                ))}
              </dl>
              {hints.thumbnail && (
                <div className="mx-auto w-full max-w-sm overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lineThumbnailUrl(lineRef, guesses, gaveUp)}
                    alt={`${hints.thumbnail === "blurred" ? "Blurred" : "Clear"} thumbnail of the map`}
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
