// Simplified shapes of Trackmania's road and platform blocks. Sizes and heights
// were measured from where record runs touched each block.

export type Vec = [x: number, y: number, z: number]

// A block's name, the corner of its footprint in metres and its quarter turns
export type TrackBlock = [
  name: string,
  x: number,
  y: number,
  z: number,
  turns: number,
]

// Road without a known block: where the car was and which way its roof pointed
export type TrackStrip = [...position: Vec, ...up: Vec][]

export interface Track {
  blocks: TrackBlock[]
  strips: TrackStrip[]
}

export const CELL = 32
// Driving surface to either side of a road's centre line
export const ROAD_HALF_WIDTH = 13

interface Shape {
  // Footprint in cells
  width: number
  length: number
  // u runs along the block and v across it, both from 0 to 1
  at: (u: number, v: number) => Vec
}

type Height = (u: number, v: number) => number

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const easeIn = (t: number) => t * t
const easeOut = (t: number) => 1 - (1 - t) * (1 - t)
const smooth = (t: number) => t * t * (3 - 2 * t)
const flat: Height = () => 0

const FAMILY =
  /^((?:Snow)?Road(?:Tech|Dirt|Bump|Ice|Water)?|TrackWall|DecoWall|Platform(?:Tech|Dirt|Ice|Grass|Plastic|Water)?|DecoPlatform(?:Dirt|Ice|Grass)?|Open(?:Tech|Dirt|Grass|Ice)(?:Road|Zone))(?=[A-Z]|$)(.*?)(?:OnLandHill\d?)?$/
// Parts that sit on an ordinary piece of road, which the rest of the name describes
const EXTRAS =
  /^(?:Checkpoint|StartFinish|Start|Finish|Multilap|Special(?:TurboRoulette|Turbo2?|Boost2?|NoEngine|SlowMotion|Fragile|NoSteering|NoBrakes?|Cruise|Reset)|ToRoad(?:Tech|Dirt|Bump|Ice|Water)(?:Diag(?:Left|Right))?|ToTheme(?:Snow|Rally|Desert)Road|ToDecoWall)/

const across = (v: number) => CELL / 2 + (v * 2 - 1) * ROAD_HALF_WIDTH
// Walls can be driven on along their top
const WALL_TOP = 6

// A road's height on its low and high side while banked
const bank = (v: number) => mix(0.8, 6.8, v)

function straightRoad(length: number, height: Height): Shape {
  return {
    width: 1,
    length,
    at: (u, v) => [across(v), height(u, v), u * length * CELL],
  }
}

// From the west side to the north side; v runs from the inside to the outside
function curvedRoad(size: number, height: Height): Shape {
  const radius = (size - 0.5) * CELL
  return {
    width: size,
    length: size,
    at: (u, v) => {
      const r = radius + (v * 2 - 1) * ROAD_HALF_WIDTH
      const angle = (u * Math.PI) / 2
      return [
        r * Math.sin(angle),
        height(u, v),
        size * CELL - r * Math.cos(angle),
      ]
    },
  }
}

function roadShape(name: string): Shape | null {
  const rest = name
    .replace(/^WithWall/, "")
    .replace(EXTRAS, "")
    .replace(
      /^With(?:Wall|Hole).*$|^Hole$|^Straight$|^Narrow(?:Side|Center)?$/,
      ""
    )
  if (rest === "" || rest === "Left" || rest === "Right")
    return straightRoad(1, flat)
  if (rest === "X2" || rest === "StraightX2") return straightRoad(2, flat)
  if (/^Branch(?:TShaped|Cross|Straight|YShaped)?$|^Deadend/.test(rest))
    return rest.startsWith("BranchY") ? null : platformShape("Base")

  let m = rest.match(/^Curve(\d)/)
  if (m) return curvedRoad(+m[1], flat)

  m = rest.match(/^TiltCurve(\d)(Up|Down)?(Left|Right)?/)
  if (m) {
    const [, size, way, side] = m
    if (!way) return curvedRoad(+size, (_, v) => bank(v))
    const rise = +size > 1 ? 8 : 0
    const bankedWest = (way === "Down") === (side === "Right")
    return curvedRoad(+size, (u, v) => {
      const t = smooth(bankedWest ? 1 - u : u)
      const height = (rise + bank(v)) * t
      return way === "Down" ? height : 8 + rise - height
    })
  }

  m = rest.match(/^TiltTransition2Down(Left|Right)CurveIn$/)
  if (m) {
    const right = m[1] === "Right"
    return curvedRoad(2, (u, v) => mix(bank(v), 8, smooth(right ? u : 1 - u)))
  }

  m = rest.match(/^Ramp(Low|Med)$/)
  if (m) {
    const rise = m[1] === "Low" ? 3.6 : 7
    return straightRoad(1, (u) => rise * easeIn(u))
  }

  m = rest.match(/^TiltTransition([12])(Up|Down)(Left|Right)$/)
  if (m) {
    const [, length, way, side] = m
    const rightHigh = (way === "Down") === (side === "Right")
    const top = way === "Down" ? 8 : 0
    return straightRoad(+length, (u, v) =>
      mix(bank(rightHigh ? v : 1 - v), top, smooth(u))
    )
  }

  if (/^Tilt(?:Straight|Right)$/.test(rest))
    return straightRoad(1, (_, v) => bank(1 - v))
  if (rest === "TiltLeft") return straightRoad(1, (_, v) => bank(v))

  m = rest.match(/^Slope(?:Start|End|Straight|Base|Up|Down)(2)?(x1)?$/)
  if (m) {
    const length = m[2] ? 2 : 1
    const rise = m[1] && !m[2] ? 16 : 8
    if (rest.startsWith("SlopeStart"))
      return straightRoad(length, (u) => rise * easeIn(u))
    if (rest.startsWith("SlopeEnd"))
      return straightRoad(length, (u) => rise * easeOut(u))
    if (rest === "SlopeDown") return straightRoad(1, (u) => rise * (1 - u))
    return straightRoad(length, (u) => rise * u)
  }

  m = rest.match(/^ChicaneX(\d)(Left|Right)$/)
  if (m) {
    const [from, to] = m[2] === "Left" ? [0, CELL] : [CELL, 0]
    const length = +m[1]
    return {
      width: 2,
      length,
      at: (u, v) => [
        across(v) + mix(from, to, smooth(u)),
        0,
        u * length * CELL,
      ],
    }
  }
  return null
}

const square = (height: Height, size = 1): Shape => ({
  width: size,
  length: size,
  at: (u, v) => [v * size * CELL, height(u, v), u * size * CELL],
})

// Part of a ring around the north-west corner, between two radii in cells
const ring = (
  size: number,
  inner: number,
  outer: number,
  height: (v: number) => number
): Shape => ({
  width: size,
  length: size,
  at: (u, v) => {
    const r = mix(inner, outer, v) * CELL
    const angle = (u * Math.PI) / 2
    return [r * Math.sin(angle), height(v), size * CELL - r * Math.cos(angle)]
  },
})

function platformShape(name: string): Shape | null {
  if (/^ToDecoWall$/.test(name)) return square((u) => mix(-2, 0, u))
  const rest = name
    .replace(/^Base(?=Slope)/, "")
    .replace(EXTRAS, "")
    .replace(/(?:With(?:Hole|Wall)|InGround|OnDecoWall).*$/, "")
  if (/^(?:Base|Straight|Diag\d?|End\w*|ZoneCenter|X2|)$/.test(rest))
    return /Slope/.test(rest) ? null : square(flat)

  const slope = rest.match(
    /^(?:Straight)?(Slope|Tilt)(2)?(Base|Straight|Start|End|Up|Down|Left|Right)?$/
  )
  if (slope) {
    const [, , steep, part = "Right"] = slope
    const rise = steep ? 16 : 8
    const heights: Record<string, Height> = {
      Base: (u) => rise * u,
      Straight: (u) => rise * u,
      Up: (u) => rise * u,
      Down: (u) => rise * (1 - u),
      Left: (_, v) => rise * (1 - v),
      Right: (_, v) => rise * v,
      // Half the rise, because the slope only builds up here
      Start: (u) => (rise / 2) * easeIn(u),
      End: (u) => (rise / 2) * easeOut(u),
    }
    return square(heights[part])
  }

  let m = rest.match(/^TiltTransition2(Up|Down)(Left|Right)$/)
  if (m) {
    const rightHigh = (m[1] === "Down") === (m[2] === "Right")
    const top = m[1] === "Down" ? 16 : 0
    return square((u, v) => mix(16 * (rightHigh ? v : 1 - v), top, smooth(u)))
  }

  m = rest.match(/^(Slope2?(?:Base)?)?Curve(\d)(In|Out)?/)
  if (m) {
    const size = +m[2]
    const rise = !m[1] ? 0 : m[1].startsWith("Slope2") ? 16 : 8
    if (!rise)
      return m[3] === "In" ? square(flat, size) : ring(size, 0, size, () => 0)
    return ring(size, size - 1, size, (v) =>
      m![3] === "In" ? rise * v : rise * (1 - v)
    )
  }
  return null
}

// Some families lie higher or lower than the rest
function liftOf(family: string, rest: string) {
  const slanted = /Slope|Tilt/.test(rest)
  if (/^(?:TrackWall|DecoWall|SnowRoad|Platform)$/.test(family))
    return slanted ? (family === "DecoWall" ? -1.3 : 0) : WALL_TOP
  if (family === "RoadDirt") return -1.2
  return family === "RoadBump" ? 0.7 : 0
}

function makeShape(name: string): Shape | null {
  const [, family, rest] = name.match(FAMILY) ?? []
  if (!family) return null
  const shape =
    /Road|TrackWall/.test(family) && !family.startsWith("Open")
      ? roadShape(rest)
      : platformShape(rest)
  const lift = liftOf(family, rest)
  if (!shape || !lift) return shape
  // Wall slopes rise sideways
  const sideways = family === "DecoWall" && /^Slope2?[A-Z][a-z]+$/.test(rest)
  const { at } = shape
  return {
    ...shape,
    at: (u, v) => {
      const [x, y, z] = sideways ? at(v, u) : at(u, v)
      return sideways ? [z, y + lift, x] : [x, y + lift, z]
    },
  }
}

const shapes = new Map<string, Shape | null>()

function shapeOf(name: string): Shape | null {
  let shape = shapes.get(name)
  if (shape === undefined) {
    shape = makeShape(name)
    shapes.set(name, shape)
  }
  return shape
}

export const blockSize = (name: string) => shapeOf(name)

// The block's driving surface as a grid of points, or null for a shape we don't know.
// `detail` is the number of steps per cell.
export function blockSurface(
  [name, x, y, z, turns]: TrackBlock,
  detail: number
): Vec[][] | null {
  const shape = shapeOf(name)
  if (!shape) return null
  const { width, length, at } = shape
  const [w, l] = turns % 2 ? [length, width] : [width, length]
  const rows = length * detail
  const columns = width * detail
  return Array.from({ length: rows + 1 }, (_, i) =>
    Array.from({ length: columns + 1 }, (_, j): Vec => {
      const [px, py, pz] = at(i / rows, j / columns)
      let dx = px - (width * CELL) / 2
      let dz = pz - (length * CELL) / 2
      for (let t = 0; t < turns; t++) [dx, dz] = [-dz, dx]
      return [x + (w * CELL) / 2 + dx, y + py, z + (l * CELL) / 2 + dz]
    })
  )
}
