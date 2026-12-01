"use client"

import { BookOpenIcon, TrophyIcon } from "lucide-react"

import { ALL_BADGES, MEDALS, ROLLS_PER_RUN, type Rarity } from "@/lib/scoring"
import type { Stats } from "@/lib/storage"
import { buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { BadgeChip } from "@/components/game/badge-chip"

const RARITY_ORDER: Rarity[] = [
  "legendary",
  "epic",
  "rare",
  "uncommon",
  "common",
]

export function HowToPlayDialog() {
  return (
    <Dialog>
      <DialogTrigger
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <BookOpenIcon aria-hidden="true" /> How to play
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>How to play</DialogTitle>
        <DialogDescription>
          Roll {ROLLS_PER_RUN} random maps from Trackmania Exchange and score as
          many points as you can.
        </DialogDescription>
        <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-sm">
          <li>
            Each map is scored in 9 categories worth up to 1,000 points each:
            Vintage, Duration, Fame, Traffic, Difficulty, Tag rarity, Vibes,
            Craft and Speedrun.
          </li>
          <li>
            Special features unlock badges that add bonus points and go into
            your collection.
          </li>
          <li>
            You get one <strong>Restart</strong> per run to reroll a map you
            don&apos;t like. It might get worse.
          </li>
          <li>
            <strong>Daily</strong>: everyone gets the same maps, including the
            same spare map for the restart. One attempt per UTC day, so choose
            wisely when to restart.
          </li>
          <li>
            <strong>Free play</strong>: fully random maps, as many runs as you
            like.
          </li>
          <li>Your run total earns a medal:</li>
        </ul>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {MEDALS.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-2 rounded-lg border px-3 py-2"
            >
              <span aria-hidden="true">{m.emoji}</span>
              <span className="font-medium">{m.name}</span>
              <span className="ml-auto text-muted-foreground tabular-nums">
                {m.min.toLocaleString("en")}+
              </span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function CollectionDialog({ stats }: { stats: Stats }) {
  const unlocked = ALL_BADGES.filter((b) => stats.badges[b.id]).length
  const sorted = [...ALL_BADGES].sort(
    (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)
  )

  return (
    <Dialog>
      <DialogTrigger
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <TrophyIcon aria-hidden="true" /> Collection
        <span className="text-muted-foreground tabular-nums">
          {unlocked}/{ALL_BADGES.length}
        </span>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Badge collection</DialogTitle>
        <DialogDescription>
          {unlocked} of {ALL_BADGES.length} badges found · {stats.runs} runs
          played · best {stats.best.toLocaleString("en")} points
        </DialogDescription>
        <div className="mt-4 flex flex-wrap gap-2">
          {sorted.map((b) => (
            <BadgeChip
              key={b.id}
              badge={b}
              locked={!stats.badges[b.id]}
              count={stats.badges[b.id]}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
