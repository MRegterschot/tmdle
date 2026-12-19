import { readBody } from "@/lib/server/gbx"

// Reads the placed blocks from a Trackmania 2020 .Map.Gbx file.

const COMMON_CHUNK = 0x0304300d
const PARAMETERS_CHUNK = 0x03043011
const COLLECTOR_CLASS = 0x0301b000
const END_OF_NODE = 0xfacade01
const NONE = 0xffffffff
const BLOCKS_CHUNK = Buffer.from([0x1f, 0x30, 0x04, 0x03])
const END_MARKER = Buffer.from([0x01, 0xde, 0xca, 0xfa])
const MAX_BLOCKS = 200_000

const HAS_SKIN = 0x8000
const HAS_WAYPOINT = 0x100000
const IS_FREE = 0x20000000

export interface MapBlock {
  name: string
  // Quarter turns
  turns: number
  // Grid cell of the corner with the lowest coordinates
  x: number
  y: number
  z: number
}

export interface MapBlocks {
  // Grid size of the stadium
  size: [x: number, y: number, z: number]
  blocks: MapBlock[]
}

export function readMapBlocks(file: Buffer): MapBlocks {
  const body = readBody(file)
  let p = 0
  const int = () => {
    p += 4
    return body.readUInt32LE(p - 4)
  }
  const string = () => {
    const length = int()
    if (p + length > body.length) throw new Error("Corrupt map string")
    p += length
    return body.toString("utf8", p - length, p)
  }

  // Names are written out once and referred to by number after that
  const names: string[] = []
  let started = false
  const name = () => {
    if (!started) {
      started = true
      int()
    }
    const value = int()
    const index = value & 0x3fffffff
    if (value === NONE || value >>> 30 === 0) return ""
    if (index === 0) {
      names.push(string())
      return names.at(-1)!
    }
    if (index > names.length) throw new Error("Unknown name in map")
    return names[index - 1]
  }

  // The same goes for nodes. True when the node itself follows.
  const nodes = new Set<number>()
  const node = () => {
    const index = int()
    if (index === NONE || nodes.has(index)) return false
    nodes.add(index)
    return true
  }
  const skipNode = () => {
    const end = body.indexOf(END_MARKER, p)
    if (end < 0) throw new Error("Corrupt map node")
    p = end + 4
  }

  if (int() !== COMMON_CHUNK) throw new Error("Not a Trackmania 2020 map")
  for (let i = 0; i < 3; i++) name()
  if (int() !== PARAMETERS_CHUNK) throw new Error("Unexpected map layout")
  if (node()) {
    if (int() !== COLLECTOR_CLASS) throw new Error("Unexpected map layout")
    p += 4
    for (let n = int(); n > 0; n--) {
      for (let i = 0; i < 3; i++) name()
      p += 4
    }
    if (int() !== END_OF_NODE) throw new Error("Unexpected map layout")
  }

  const start = body.indexOf(BLOCKS_CHUNK, p)
  if (start < 0) throw new Error("Map has no blocks")
  // The author's embedded ghost declares names too, which the blocks count from
  for (let i = p; i + 8 < start; i++) {
    if (body.readUInt32LE(i) !== 0x40000000) continue
    const end = i + 8 + body.readUInt32LE(i + 4)
    if (end === i + 8 || end > Math.min(start, i + 108)) continue
    const text = body.toString("latin1", i + 8, end)
    if (!/^[\w \-.]+$/.test(text)) continue
    names.push(text)
    started = true
    i = end - 1
  }

  p = start + 4
  for (let i = 0; i < 3; i++) name()
  string()
  for (let i = 0; i < 3; i++) name()
  const size: MapBlocks["size"] = [int(), int(), int()]
  p += 4
  const version = int()
  const count = int()
  if (version !== 6 || count > MAX_BLOCKS)
    throw new Error("Unexpected map layout")

  const blocks: MapBlock[] = []
  let read = 0
  // Some blocks aren't included in the count
  while (read < count || body.readUInt32LE(p) >>> 30 > 0) {
    const block = {
      name: name(),
      turns: body[p] & 3,
      x: body[p + 1] - 1,
      y: body[p + 2],
      z: body[p + 3] - 1,
    }
    p += 4
    const flags = int()
    if (flags === NONE) continue
    read++
    if (flags & HAS_SKIN) {
      name()
      if (node()) skipNode()
    }
    if (flags & HAS_WAYPOINT && node()) skipNode()
    // Freely placed blocks keep their position elsewhere
    if (!(flags & IS_FREE)) blocks.push(block)
  }
  return { size, blocks }
}
