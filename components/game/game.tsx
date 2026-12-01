"use client"

import { useState } from "react"
import { CalendarDaysIcon, DicesIcon, FlagIcon } from "lucide-react"

import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { DailyPlay } from "@/components/game/daily-play"
import { FreePlay } from "@/components/game/free-play"
import {
  CollectionDialog,
  HowToPlayDialog,
} from "@/components/game/info-dialogs"
import { useStats } from "@/components/game/use-stats"

type Mode = "daily" | "free"

export function Game() {
  const stats = useStats()
  const [mode, setMode] = useState<Mode>("daily")

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FlagIcon className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">TMdle</h1>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Roll random Trackmania maps for points
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1">
          <HowToPlayDialog />
          <CollectionDialog stats={stats} />
        </nav>
      </header>

      <SegmentedControl
        aria-label="Game mode"
        value={mode}
        onValueChange={(value) => value && setMode(value as Mode)}
        className="self-start"
      >
        <SegmentedControlItem value="daily">
          <CalendarDaysIcon aria-hidden="true" /> Daily
        </SegmentedControlItem>
        <SegmentedControlItem value="free">
          <DicesIcon aria-hidden="true" /> Free play
        </SegmentedControlItem>
      </SegmentedControl>

      {/* Keep both mounted so switching modes doesn't lose a free play run */}
      <div hidden={mode !== "daily"} className="flex flex-col gap-6 sm:gap-8">
        <DailyPlay />
      </div>
      <div hidden={mode !== "free"} className="flex flex-col gap-6 sm:gap-8">
        <FreePlay />
      </div>
    </div>
  )
}
