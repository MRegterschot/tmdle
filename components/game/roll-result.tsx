"use client"

import Image from "next/image"
import { ExternalLinkIcon, InfoIcon } from "lucide-react"

import { formatTime, CATEGORY_MAX, type ScoredMap } from "@/lib/scoring"
import { playBadge, playCategory } from "@/lib/sounds"
import { mapUrl, thumbnailUrl, type TmxMap } from "@/lib/tmx"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Meter } from "@/components/ui/meter"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { BadgeChip } from "@/components/game/badge-chip"
import { MapName } from "@/components/game/map-name"
import { useCountUp } from "@/hooks/use-count-up"
import { useStagedReveal } from "@/hooks/use-staged-reveal"

interface RollResultProps {
  map: TmxMap
  score: ScoredMap
  // Reveal categories and badges one by one, this many ms apart
  stagger?: number
  onRevealed?: () => void
}

export function RollResult({
  map,
  score,
  stagger,
  onRevealed,
}: RollResultProps) {
  const steps = score.categories.length + score.badges.length
  const step = useStagedReveal(steps, stagger ?? null, onRevealed, (i) => {
    const category = score.categories[i]
    if (category) playCategory(i, category.points)
    else playBadge(score.badges[i - score.categories.length].rarity)
  })
  const shownCategories = Math.min(step, score.categories.length)
  const shownBadges = Math.max(0, step - score.categories.length)
  const revealing = step < steps

  const target = revealing
    ? score.categories
        .slice(0, shownCategories)
        .reduce((s, c) => s + c.points, 0) +
      score.badges.slice(0, shownBadges).reduce((s, b) => s + b.points, 0)
    : score.total
  const total = useCountUp(target, stagger ? Math.min(stagger, 700) : 900)
  const authors = map.Authors?.map((a) => a.User.Name).join(", ") || "Unknown"

  return (
    <Card className="animate-in gap-0 overflow-hidden py-0 duration-500 fade-in-0 slide-in-from-bottom-2">
      <div className="relative aspect-video w-full bg-muted sm:aspect-[21/9]">
        {map.HasThumbnail && (
          <Image
            src={thumbnailUrl(map.MapId)}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 720px"
            className="object-cover"
            loading="eager"
            unoptimized
          />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/35 to-black/10" />
        <a
          href={mapUrl(map.MapId)}
          target="_blank"
          rel="noreferrer"
          className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-black/70"
        >
          #{map.MapId} on TMX
          <ExternalLinkIcon className="size-3" aria-hidden="true" />
        </a>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 text-white sm:p-6">
          <div className="min-w-0">
            <h2 className="line-clamp-2 text-xl leading-tight font-bold tracking-tight sm:text-2xl">
              <MapName gbxName={map.GbxMapName} fallback={map.Name} />
            </h2>
            <p className="mt-1 truncate text-sm text-white/75">
              by {authors} · AT {formatTime(map.Medals?.Author || map.Length)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div
              className={cn(
                "text-3xl font-black tabular-nums transition-transform sm:text-5xl",
                revealing && "scale-105"
              )}
            >
              {total.toLocaleString("en")}
            </div>
            <div className="text-[10px] tracking-[0.2em] text-white/70 uppercase sm:text-xs">
              points
            </div>
          </div>
        </div>
      </div>

      <CardContent className="flex flex-col gap-8 p-5 sm:p-6">
        {map.Tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {map.Tags.map((t) => (
              <Badge key={t.TagId} variant="secondary">
                {t.Name}
              </Badge>
            ))}
          </div>
        )}

        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {score.categories.map((c, i) => {
            const shown = i < shownCategories
            const current = revealing && i === shownCategories - 1
            return (
              <div
                key={c.id}
                className={cn(
                  "-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-1 transition-[background-color,opacity] duration-500",
                  !shown && "opacity-40",
                  current && "bg-primary/5"
                )}
              >
                <Meter
                  value={shown ? c.points : 0}
                  max={CATEGORY_MAX}
                  label={
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {c.label}
                      <Tooltip>
                        <TooltipTrigger
                          render={<button type="button" />}
                          aria-label={`About ${c.label}`}
                          className="text-muted-foreground"
                        >
                          <InfoIcon className="size-3.5" aria-hidden="true" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-60">
                          {c.description}
                        </TooltipContent>
                      </Tooltip>
                    </span>
                  }
                  showValue={shown}
                  format={{ style: "decimal" }}
                  className="space-y-1.5"
                  indicatorClassName={cn(
                    "duration-700 ease-out",
                    c.points >= 750 && "bg-amber-500"
                  )}
                />
                <p
                  className="truncate text-xs text-muted-foreground"
                  title={shown ? c.detail : undefined}
                >
                  {shown ? c.detail : "…"}
                </p>
              </div>
            )
          })}
        </div>

        <div className="flex flex-col gap-3 border-t pt-6">
          <h3 className="text-sm font-medium">
            Badges{" "}
            <span className="text-muted-foreground">
              {revealing
                ? "…"
                : score.badgeTotal
                  ? `+${score.badgeTotal.toLocaleString("en")}`
                  : "none this time"}
            </span>
          </h3>
          {shownBadges > 0 && (
            <div className="flex flex-wrap gap-2">
              {score.badges.slice(0, shownBadges).map((b) => (
                <BadgeChip
                  key={b.id}
                  badge={b}
                  className="animate-in duration-300 fade-in-0 zoom-in-50"
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
