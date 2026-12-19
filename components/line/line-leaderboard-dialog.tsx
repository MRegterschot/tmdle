"use client"

import { LeaderboardShell } from "@/components/game/leaderboard-shell"
import { MAX_GUESSES, type LineLeaderboard } from "@/lib/line"

export function LineLeaderboardDialog({ signedIn }: { signedIn: boolean }) {
  return (
    <LeaderboardShell<LineLeaderboard["entries"][number]>
      signedIn={signedIn}
      endpoint="/api/line/leaderboard"
      description="Fewer guesses, more points: 6 for a win on the first guess, down to 1 on the sixth."
      signInHref="/api/auth/login?from=/line"
      signInNote="to count your games on the leaderboard."
      renderColumns={(board) => (
        <>
          <th className="pb-2 text-left">Player</th>
          <th className="w-16 pb-2 text-right">
            {board === "today" ? "Guesses" : "Won"}
          </th>
          <th className="w-16 pb-2 text-right">Points</th>
        </>
      )}
      renderCells={(entry, board) => (
        <>
          <td
            className="max-w-0 truncate py-2 pr-2 font-medium"
            title={entry.name}
          >
            {entry.name}
          </td>
          <td className="py-2 text-right tabular-nums">
            {board === "today"
              ? `${entry.guesses ?? "X"}/${MAX_GUESSES}`
              : `${entry.wins}/${entry.days}`}
          </td>
          <td className="py-2 text-right tabular-nums">
            {entry.points.toLocaleString("en")}
          </td>
        </>
      )}
    />
  )
}
