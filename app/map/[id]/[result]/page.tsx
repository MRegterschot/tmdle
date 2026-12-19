import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { DicesIcon, FlagIcon } from "lucide-react"

import { RollResult } from "@/components/game/roll-result"
import { buttonVariants } from "@/components/ui/button"
import { dailyNumber } from "@/lib/daily"
import { medalFor } from "@/lib/scoring"
import { loadSharedRoll } from "@/lib/server/shared-roll"
import { categoryGrid } from "@/lib/share"
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"
import { stripTmFormat } from "@/lib/tm-format"

interface Props {
  params: Promise<{ id: string; result: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, result } = await params
  // Without a map name the site defaults still make a usable embed
  const roll = await loadSharedRoll(id, result).catch(() => null)
  if (!roll) return {}
  const name = stripTmFormat(roll.map.GbxMapName || roll.map.Name)
  const title = `${name} · ${SITE_NAME}`
  return {
    title,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description: SITE_DESCRIPTION,
      url: `/map/${id}/${result}`,
    },
  }
}

// A player's roll, opened from a shared link or the leaderboard.
export default async function Page({ params }: Props) {
  const { id, result } = await params
  const roll = await loadSharedRoll(id, result)
  if (!roll) notFound()
  const { map, score, player, date } = roll
  const medal = medalFor(score.total)

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="text-xl font-black tracking-tight">{SITE_NAME}</span>
        </Link>
        <Link href="/" className={buttonVariants({ size: "sm" })}>
          <DicesIcon aria-hidden="true" />
          Play today&apos;s daily
        </Link>
      </header>
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="max-w-full text-2xl font-bold tracking-tight break-words">
          {player ? `${player}'s roll` : "Shared roll"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {date && `Daily #${dailyNumber(date)} · `}
          {medal ? `${medal.emoji} ${medal.name} medal` : "🏁 No medal"}
        </p>
        <p className="text-2xl tracking-[0.15em]">{categoryGrid(score)}</p>
      </div>
      <RollResult map={map} score={score} />
    </main>
  )
}
