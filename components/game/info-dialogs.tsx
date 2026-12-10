"use client"

import { BookOpenIcon, TrophyIcon } from "lucide-react"

import {
  ALL_BADGES,
  BADGE_GROUPS,
  MEDALS,
  ROLLS_PER_RUN,
  type Rarity,
} from "@/lib/scoring"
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
        aria-label="How to play"
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <BookOpenIcon aria-hidden="true" />
        <span className="hidden sm:inline">How to play</span>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>How to play</DialogTitle>
        <DialogDescription>
          Roll random maps from Trackmania Exchange and score as many points as
          you can.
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
            Pure luck counts too: poker hands in the map ID, odd author times,
            silly map names and upload dates all have badges. Hover or tap a
            locked badge in your collection for a hint.
          </li>
          <li>
            You get one <strong>Restart</strong> per run to reroll a map you
            don&apos;t like. It might get worse.
          </li>
          <li>
            <strong>Daily</strong>: one roll per UTC day, and everyone gets
            their own random map. Share it and compare with friends.
          </li>
          <li>
            <strong>Free play</strong>: runs of {ROLLS_PER_RUN} fully random
            maps with one Restart, as many as you like.
          </li>
          <li>Your daily score or run total earns a medal:</li>
        </ul>
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-2 text-left font-medium">Medal</th>
              <th className="py-2 text-right font-medium">Daily</th>
              <th className="py-2 text-right font-medium">Free play</th>
              <th className="py-2 text-right font-medium">Rarity</th>
            </tr>
          </thead>
          <tbody>
            {MEDALS.map((m) => (
              <tr key={m.id} className="border-b last:border-0">
                <th scope="row" className="py-2 text-left font-medium">
                  <span aria-hidden="true">{m.emoji}</span> {m.name}
                </th>
                <td className="text-right">{m.daily.toLocaleString("en")}</td>
                <td className="text-right">{m.run.toLocaleString("en")}</td>
                <td className="text-right text-muted-foreground">
                  top {m.top}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  )
}

export function CollectionDialog({ stats }: { stats: Stats }) {
  const unlocked = ALL_BADGES.filter((b) => stats.badges[b.id]).length
  const groups = BADGE_GROUPS.map(({ name, badges }) => ({
    name,
    found: badges.filter((b) => stats.badges[b.id]).length,
    badges: [...badges].sort(
      (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)
    ),
  }))

  return (
    <Dialog>
      <DialogTrigger
        aria-label={`Collection, ${unlocked} of ${ALL_BADGES.length} badges`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <TrophyIcon aria-hidden="true" />
        <span className="hidden sm:inline">Collection</span>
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
        <div className="mt-4 flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g.name}>
              <h3 className="mb-2 text-sm font-medium">
                {g.name}{" "}
                <span className="text-muted-foreground tabular-nums">
                  {g.found}/{g.badges.length}
                </span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {g.badges.map((b) => (
                  <BadgeChip
                    key={b.id}
                    badge={b}
                    locked={!stats.badges[b.id]}
                    count={stats.badges[b.id]}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
