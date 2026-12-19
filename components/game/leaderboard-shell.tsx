"use client"

import { useEffect, useState, type ReactNode } from "react"
import { MedalIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import type { Board } from "@/lib/leaderboard"

type Entry = { rank: number; name: string; isMe: boolean }
type Leaderboard<E> = { entries: E[]; me: E | null; players: number }
type Result<E> = { key: string; data?: Leaderboard<E>; error?: true }

type Props<E> = {
  signedIn: boolean
  endpoint: string
  description: string
  signInHref: string
  signInNote: string
  renderColumns: (board: Board) => ReactNode
  renderCells: (entry: E, board: Board) => ReactNode
}

export function LeaderboardShell<E extends Entry>({
  signedIn,
  endpoint,
  description,
  signInHref,
  signInNote,
  renderColumns,
  renderCells,
}: Props<E>) {
  const [open, setOpen] = useState(false)
  const [board, setBoard] = useState<Board>("today")
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<Result<E> | null>(null)
  const key = `${endpoint}:${board}:${retry}`

  useEffect(() => {
    if (!open) return
    let active = true
    fetch(`${endpoint}?board=${board}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Leaderboard request failed")
        return (await response.json()) as Leaderboard<E>
      })
      .then((data) => {
        if (active) setResult({ key, data })
      })
      .catch(() => {
        if (active) setResult({ key, error: true })
      })
    return () => {
      active = false
    }
  }, [open, board, retry, key, endpoint])

  const data = result?.key === key ? result.data : undefined
  const failed = result?.key === key && result.error
  const entries = data?.entries ?? []
  const outsideMe =
    data?.me && !entries.some((entry) => entry.isMe) ? data.me : null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label="Leaderboard"
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <MedalIcon aria-hidden="true" />
        <span className="hidden sm:inline">Leaderboard</span>
      </DialogTrigger>
      <DialogContent className="max-w-xl p-4 sm:p-6">
        <DialogTitle>Leaderboard</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <div className="mt-4 flex justify-center">
          <SegmentedControl
            aria-label="Leaderboard period"
            value={board}
            onValueChange={(value) => {
              if (value) setBoard(value as Board)
            }}
          >
            <SegmentedControlItem value="today">Today</SegmentedControlItem>
            <SegmentedControlItem value="all">All time</SegmentedControlItem>
          </SegmentedControl>
        </div>
        {!signedIn && (
          <p className="mt-3 text-sm text-muted-foreground">
            <a className="underline" href={signInHref}>
              Sign in with Trackmania
            </a>{" "}
            {signInNote}
          </p>
        )}
        <div className="mt-4">
          {failed ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Could not load the leaderboard.{" "}
              <button
                className="text-foreground underline"
                onClick={() => setRetry((value) => value + 1)}
              >
                Try again
              </button>
            </div>
          ) : !data ? (
            <p
              className="py-8 text-center text-sm text-muted-foreground"
              role="status"
            >
              Loading leaderboard…
            </p>
          ) : entries.length === 0 && !outsideMe ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No scores yet.
            </p>
          ) : (
            <>
              <p className="mb-2 text-sm text-muted-foreground">
                {data.players.toLocaleString("en")}{" "}
                {data.players === 1 ? "player" : "players"}
              </p>
              <div className="max-h-[55vh] overflow-y-auto">
                <table className="w-full table-fixed text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="w-10 pb-2 text-left">Rank</th>
                      {renderColumns(board)}
                    </tr>
                  </thead>
                  <tbody>
                    {[...entries, ...(outsideMe ? [outsideMe] : [])].map(
                      (entry, index) => (
                        <tr
                          key={`${entry.rank}-${entry.name}-${index}`}
                          className={entry.isMe ? "bg-muted/70" : undefined}
                        >
                          <th
                            scope="row"
                            className="w-10 py-2 pr-2 text-left font-medium tabular-nums"
                          >
                            {["🥇", "🥈", "🥉"][entry.rank - 1] ? (
                              <>
                                <span aria-hidden="true">
                                  {["🥇", "🥈", "🥉"][entry.rank - 1]}
                                </span>
                                <span className="sr-only">
                                  Rank {entry.rank}
                                </span>
                              </>
                            ) : (
                              entry.rank
                            )}
                          </th>
                          {renderCells(entry, board)}
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
