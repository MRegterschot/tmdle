"use client"

import Image from "next/image"
import { ExternalLinkIcon, InfoIcon } from "lucide-react"

import { formatTime, CATEGORY_MAX, type ScoredMap } from "@/lib/scoring"
import { mapUrl, thumbnailUrl, type TmxMap } from "@/lib/tmx"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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

export function RollResult({ map, score }: { map: TmxMap; score: ScoredMap }) {
  const total = useCountUp(score.total)
  const authors = map.Authors?.map((a) => a.User.Name).join(", ") || "Unknown"

  return (
    <Card className="animate-in overflow-hidden pt-0 duration-500 fade-in-0 slide-in-from-bottom-2">
      <div className="relative aspect-[21/9] w-full bg-muted">
        {map.HasThumbnail && (
          <Image
            src={thumbnailUrl(map.MapId)}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 640px"
            className="object-cover"
            unoptimized
          />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white">
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold tracking-tight">
              <MapName gbxName={map.GbxMapName} fallback={map.Name} />
            </h2>
            <p className="text-sm text-white/80">
              by {authors} · AT {formatTime(map.Medals?.Author || map.Length)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-4xl font-black tabular-nums">
              {total.toLocaleString("en")}
            </div>
            <div className="text-xs tracking-widest text-white/70 uppercase">
              points
            </div>
          </div>
        </div>
      </div>

      <CardHeader className="flex flex-row flex-wrap items-center gap-2">
        {map.Tags?.map((t) => (
          <Badge key={t.TagId} variant="secondary">
            {t.Name}
          </Badge>
        ))}
        <a
          href={mapUrl(map.MapId)}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          #{map.MapId} on TMX{" "}
          <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
        </a>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {score.categories.map((c) => (
            <div key={c.id} className="flex flex-col gap-1">
              <Meter
                value={c.points}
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
                showValue
                format={{ style: "decimal" }}
                indicatorClassName={
                  c.points >= 750 ? "bg-amber-500" : undefined
                }
              />
              <p
                className="truncate text-xs text-muted-foreground"
                title={c.detail}
              >
                {c.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">
            Badges{" "}
            <span className="text-muted-foreground">
              {score.badges.length
                ? `+${score.badgeTotal.toLocaleString("en")}`
                : "none this time"}
            </span>
          </h3>
          {score.badges.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {score.badges.map((b) => (
                <BadgeChip key={b.id} badge={b} />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
