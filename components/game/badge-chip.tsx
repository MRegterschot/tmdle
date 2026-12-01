import { cn } from "@/lib/utils"
import type { BadgeDef, Rarity } from "@/lib/scoring"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export const RARITY_STYLES: Record<Rarity, string> = {
  common: "border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  uncommon:
    "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  rare: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  epic: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  legendary:
    "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300 shadow-[0_0_12px_-2px] shadow-amber-500/40",
}

export function BadgeChip({
  badge,
  locked = false,
  count,
  className,
}: {
  badge: BadgeDef
  locked?: boolean
  count?: number
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" />}
        className={cn(
          "inline-flex cursor-default items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
          locked
            ? "border-dashed border-border text-muted-foreground opacity-60"
            : RARITY_STYLES[badge.rarity],
          className
        )}
      >
        <span aria-hidden="true">{locked ? "❔" : badge.emoji}</span>
        {locked ? "???" : badge.name}
        {!locked && (
          <span className="tabular-nums opacity-70">+{badge.points}</span>
        )}
        {count !== undefined && count > 0 && (
          <span className="tabular-nums opacity-70">×{count}</span>
        )}
      </TooltipTrigger>
      <TooltipContent>
        <span className="capitalize">{badge.rarity}</span>: {badge.description}
      </TooltipContent>
    </Tooltip>
  )
}
