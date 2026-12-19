"use client"

import Link from "next/link"
import { FlagIcon, WaypointsIcon } from "lucide-react"

import { DailyPlay } from "@/components/game/daily-play"
import {
  CollectionDialog,
  HowToPlayDialog,
} from "@/components/game/info-dialogs"
import { AccountButton } from "@/components/game/account-button"
import { LeaderboardDialog } from "@/components/game/leaderboard-dialog"
import { SoundButton } from "@/components/game/sound-button"
import { useAccount } from "@/components/game/use-account"
import { useStats } from "@/components/game/use-stats"
import { buttonVariants } from "@/components/ui/button"

export function Game() {
  const stats = useStats()
  const account = useAccount()

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">TMdle</h1>
            <p className="hidden text-xs text-muted-foreground md:block">
              Roll random Trackmania maps for points
            </p>
          </div>
        </div>
        <nav className="flex shrink-0 items-center max-sm:*:px-1.5 sm:*:px-2.5">
          <Link
            href="/line"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <WaypointsIcon aria-hidden="true" />
            <span className="max-sm:sr-only">Line</span>
          </Link>
          <HowToPlayDialog />
          <LeaderboardDialog signedIn={!!account?.user} />
          <CollectionDialog stats={stats} />
          <SoundButton />
          <AccountButton account={account} />
        </nav>
      </header>

      <DailyPlay account={account} />
    </div>
  )
}
