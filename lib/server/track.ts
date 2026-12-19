import {
  blockSize,
  blockSurface,
  CELL,
  type Track,
  type TrackBlock,
  type TrackStrip,
  type Vec,
} from "@/lib/blocks"
import type { Sample } from "@/lib/server/gbx"
import type { MapBlock, MapBlocks } from "@/lib/server/map"

const LEVEL = 8
// Height of the car on a block at level 0. The large stadiums have two kinds.
const GROUND = [-62]
const LARGE_GROUND = [-118, -38]
const LARGE_SIZE = 64
// Highest and lowest a car can be on a block, from its level
const BLOCK_TOP = 20
const BLOCK_BOTTOM = -4
// How close the car must come to a block's surface to count as driving on it
const REACH = 1.6
const REACH_UP = 1.3
const DETAIL = 16
const BUCKET = 8
const MIN_STRIP = 3

const round = (n: number, steps: number) => Math.round(n * steps) / steps

// The blocks whose surface the car touched, and which samples those were
function drivenBlocks(blocks: MapBlock[], run: Sample[], ground: number) {
  const buckets = new Map<string, number[]>()
  const cells = new Map<string, number[]>()
  run.forEach((s, i) => {
    if (!s.onGround) return
    const cell = `${Math.floor(s.x / CELL)},${Math.floor(s.z / CELL)}`
    const heights = cells.get(cell)
    if (heights) heights.push(s.y)
    else cells.set(cell, [s.y])
    const key = `${Math.floor(s.x / BUCKET)},${Math.floor(s.z / BUCKET)}`
    const bucket = buckets.get(key)
    if (bucket) bucket.push(i)
    else buckets.set(key, [i])
  })

  const driven: TrackBlock[] = []
  const touched = new Set<number>()
  for (const { name, turns, x, y, z } of blocks) {
    const size = blockSize(name)
    if (!size) continue
    const [w, l] =
      turns % 2 ? [size.length, size.width] : [size.width, size.length]
    const level = y * LEVEL + ground
    let near = false
    for (let i = 0; i < w && !near; i++)
      for (let j = 0; j < l && !near; j++)
        near = !!cells
          .get(`${x + i},${z + j}`)
          ?.some((h) => h > level + BLOCK_BOTTOM && h < level + BLOCK_TOP)
    if (!near) continue

    const block: TrackBlock = [name, x * CELL, level, z * CELL, turns]
    const hits = new Set<number>()
    for (const [px, py, pz] of blockSurface(block, DETAIL)!.flat())
      for (const i of buckets.get(
        `${Math.floor(px / BUCKET)},${Math.floor(pz / BUCKET)}`
      ) ?? []) {
        const s = run[i]
        if (
          Math.abs(s.x - px) < REACH &&
          Math.abs(s.z - pz) < REACH &&
          Math.abs(s.y - py) < REACH_UP
        )
          hits.add(i)
      }
    // A single touch can be another block passing through
    if (hits.size < 2) continue
    driven.push(block)
    hits.forEach((i) => touched.add(i))
  }
  return { driven, touched }
}

// What the car drove on: known blocks, and strips of road along the line where
// there are none. Relative to the start of the line, like its points.
export function buildTrack({ size, blocks }: MapBlocks, run: Sample[]): Track {
  const [best] = (size[0] === LARGE_SIZE ? LARGE_GROUND : GROUND)
    .map((ground) => drivenBlocks(blocks, run, ground))
    .sort((a, b) => b.touched.size - a.touched.size)

  const [start] = run
  const strips: TrackStrip[] = []
  let strip: number[] = []
  const finish = () => {
    if (strip.length >= MIN_STRIP) {
      // One sample extra on both ends, to connect to the blocks next to it
      const from = Math.max(strip[0] - 1, 0)
      const to = Math.min(strip.at(-1)! + 1, run.length - 1)
      strips.push(
        run
          .slice(from, to + 1)
          .filter((_, i, all) => i % 2 === 0 || i === all.length - 1)
          .map((s) => [
            round(s.x - start.x, 10),
            round(s.y - start.y, 10),
            round(s.z - start.z, 10),
            ...(s.up.map((n) => round(n, 100)) as Vec),
          ])
      )
    }
    strip = []
  }
  run.forEach((s, i) => {
    if (s.onGround && !best.touched.has(i)) strip.push(i)
    else finish()
  })
  finish()

  return {
    blocks: best.driven.map(([name, x, y, z, turns]) => [
      name,
      round(x - start.x, 10),
      round(y - start.y, 10),
      round(z - start.z, 10),
      turns,
    ]),
    strips,
  }
}
