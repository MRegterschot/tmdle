"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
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
import type { Board, Leaderboard } from "@/lib/leaderboard"
import { mapUrl } from "@/lib/tmx"
import { stripTmFormat } from "@/lib/tm-format"

type Result = { key: string; data?: Leaderboard; error?: true }

export function LeaderboardDialog({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false)
  const [board, setBoard] = useState<Board>("today")
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const key = `${board}:${retry}`

  useEffect(() => {
    if (!open) return
    let active = true
    fetch(`/api/leaderboard?board=${board}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Leaderboard request failed")
        return (await response.json()) as Leaderboard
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
  }, [open, board, retry, key])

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
        <DialogDescription>
          Select a player to see their roll, or their best one on all time.
        </DialogDescription>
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
            <a className="underline" href="/api/auth/login">
              Sign in with Trackmania
            </a>{" "}
            to count your rolls on the leaderboard.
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
                      <th className="w-[27%] pb-2 text-left">Player</th>
                      <th className="pb-2 text-left">Map</th>
                      <th className="w-16 pb-2 text-right">Points</th>
                      {board === "all" && (
                        <th className="w-12 pb-2 pl-2 text-right">Days</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {[...entries, ...(outsideMe ? [outsideMe] : [])].map(
                      (entry) => (
                        <tr
                          key={`${entry.rank}-${entry.name}`}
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
                          <td
                            className="max-w-0 truncate py-2 pr-2 font-medium"
                            title={entry.name}
                          >
                            <Link
                              href={entry.rollPath}
                              prefetch={false}
                              className="block truncate underline-offset-4 hover:underline"
                            >
                              {entry.name}
                            </Link>
                          </td>
                          <td className="max-w-0 truncate py-2 pr-2">
                            <a
                              className="block truncate text-muted-foreground underline-offset-4 hover:underline"
                              href={mapUrl(entry.mapId)}
                              target="_blank"
                              rel="noreferrer"
                              title={stripTmFormat(entry.mapName)}
                            >
                              {stripTmFormat(entry.mapName)}
                            </a>
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {entry.score.toLocaleString("en")}
                          </td>
                          {board === "all" && (
                            <td className="py-2 pl-2 text-right tabular-nums">
                              {entry.days}
                            </td>
                          )}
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
