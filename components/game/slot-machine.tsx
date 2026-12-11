"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"

import { playLand, playTick, startRiser } from "@/lib/sounds"
import { thumbnailUrl, type TmxMap } from "@/lib/tmx"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { MapName } from "@/components/game/map-name"

export type SlotFrame = Pick<
  TmxMap,
  "MapId" | "Name" | "GbxMapName" | "HasThumbnail"
>

const HOLD_MS = 1100

// Delay before frame i of n: fast at first, slowing down hard near the end.
const delayFor = (i: number, n: number) => 45 + 560 * (i / n) ** 3

// Cycles through map frames, decelerates and lands on the last one.
export function SlotMachine({
  frames,
  onDone,
}: {
  frames: SlotFrame[]
  onDone: () => void
}) {
  const [index, setIndex] = useState(0)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    let timer: ReturnType<typeof setTimeout>
    let i = reduced ? frames.length - 1 : 0
    const spinMs = frames.reduce(
      (ms, _, f) => ms + delayFor(f, frames.length),
      0
    )
    const stopRiser = reduced ? () => {} : startRiser(spinMs / 1000)
    const advance = () => {
      setIndex(i)
      if (i === frames.length - 1) {
        stopRiser()
        playLand()
        timer = setTimeout(() => done.current(), reduced ? 300 : HOLD_MS)
        return
      }
      playTick(i, i / frames.length)
      i++
      timer = setTimeout(advance, delayFor(i, frames.length))
    }
    advance()
    return () => {
      clearTimeout(timer)
      stopRiser()
    }
  }, [frames])

  const frame = frames[index]
  const unique = [...new Map(frames.map((f) => [f.MapId, f])).values()]
  const landed = index === frames.length - 1
  const fast = !landed && index < frames.length * 0.7

  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-shadow duration-500",
        landed && "shadow-[0_0_0_3px] shadow-amber-400/80"
      )}
      aria-live="polite"
      aria-busy={!landed}
    >
      <div className="relative aspect-video w-full bg-muted sm:aspect-[21/9]">
        {/* Every distinct thumbnail stays mounted; only the current one is visible */}
        {unique.map((f) =>
          f.HasThumbnail ? (
            <Image
              key={f.MapId}
              src={thumbnailUrl(f.MapId)}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 720px"
              className={cn(
                "object-cover transition-[filter,scale]",
                f.MapId === frame.MapId ? "opacity-100" : "opacity-0",
                fast && "scale-105 blur-[2px]",
                landed && f.MapId === frame.MapId && "duration-700"
              )}
              loading="eager"
              unoptimized
            />
          ) : null
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/40 to-black/20" />
        <div className="absolute inset-x-0 top-0 flex justify-center p-4">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold tracking-[0.2em] uppercase backdrop-blur-sm",
              landed
                ? "animate-in bg-amber-400 text-black zoom-in-75"
                : "animate-pulse bg-black/50 text-white"
            )}
          >
            {landed ? "Locked in" : "Rolling"}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-center text-white sm:p-6">
          <h2
            className={cn(
              "line-clamp-2 text-xl leading-tight font-bold tracking-tight sm:text-3xl",
              landed && "animate-in duration-500 zoom-in-90"
            )}
          >
            <MapName gbxName={frame.GbxMapName} fallback={frame.Name} />
          </h2>
          <p className="mt-1 text-xs text-white/60 tabular-nums">
            #{frame.MapId}
          </p>
        </div>
      </div>
    </Card>
  )
}
