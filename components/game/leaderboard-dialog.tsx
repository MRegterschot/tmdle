"use client"

import Link from "next/link"

import { LeaderboardShell } from "@/components/game/leaderboard-shell"
import type { LeaderboardEntry } from "@/lib/leaderboard"
import { mapUrl } from "@/lib/tmx"
import { stripTmFormat } from "@/lib/tm-format"

export function LeaderboardDialog({ signedIn }: { signedIn: boolean }) {
  return (
    <LeaderboardShell<LeaderboardEntry>
      signedIn={signedIn}
      endpoint="/api/leaderboard"
      description="Select a player to see their roll, or their best one on all time."
      signInHref="/api/auth/login"
      signInNote="to count your rolls on the leaderboard."
      renderColumns={(board) => (
        <>
          <th className="w-[27%] pb-2 text-left">Player</th>
          <th className="pb-2 text-left">Map</th>
          <th className="w-16 pb-2 text-right">Points</th>
          {board === "all" && (
            <th className="w-12 pb-2 pl-2 text-right">Days</th>
          )}
        </>
      )}
      renderCells={(entry, board) => (
        <>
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
            <td className="py-2 pl-2 text-right tabular-nums">{entry.days}</td>
          )}
        </>
      )}
    />
  )
}
