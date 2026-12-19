import * as THREE from "three"
import {
  blockSurface,
  ROAD_HALF_WIDTH,
  type Track,
  type Vec,
} from "@/lib/blocks"
import type { LinePoint } from "@/lib/line"

const UNKNOWN = "#94a3b8"
// How far a point of the line can be from a block's grid to count as on it
const NEAR = 4
const NEAR_UP = 2.5

// The colour driven on most on a block
function blockColor(
  surface: Vec[][],
  points: LinePoint[],
  colors: (string | null)[]
) {
  const grid = surface.flat()
  const xs = grid.map((p) => p[0])
  const zs = grid.map((p) => p[2])
  const [west, east] = [Math.min(...xs) - NEAR, Math.max(...xs) + NEAR]
  const [south, north] = [Math.min(...zs) - NEAR, Math.max(...zs) + NEAR]
  const counts = new Map<string, number>()
  points.forEach(([x, y, z], i) => {
    const color = colors[i]
    if (!color || x < west || x > east || z < south || z > north) return
    const near = grid.some(
      (p) =>
        Math.abs(p[0] - x) < NEAR &&
        Math.abs(p[2] - z) < NEAR &&
        Math.abs(p[1] - y) < NEAR_UP
    )
    if (near) counts.set(color, (counts.get(color) ?? 0) + 1)
  })
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? UNKNOWN
}

// `colors` has the surface colour of every point, null in the air
export function buildTrackGeometry(
  track: Track,
  points: LinePoint[],
  colors: (string | null)[]
) {
  const positions: number[] = []
  const shades: number[] = []
  const indices: number[] = []
  const borders: number[] = []
  const down = new THREE.Vector3(0, -1, 0)
  const addGrid = (
    grid: THREE.Vector3[][],
    downs: THREE.Vector3[],
    rowColors: string[]
  ) => {
    if (grid.length < 2 || grid[0].length < 2) return
    const base = positions.length / 3
    const width = grid[0].length
    const rgb = rowColors.map((color) => new THREE.Color(color).toArray())
    grid.forEach((row, i) =>
      row.forEach((p) => {
        positions.push(...p.toArray())
        shades.push(...rgb[i])
      })
    )
    for (let i = 0; i < grid.length - 1; i++) {
      for (let j = 0; j < width - 1; j++) {
        const a = base + i * width + j
        indices.push(a, a + width, a + 1, a + 1, a + width, a + width + 1)
      }
    }
    const edge = (i: number, j: number, k: number, l: number) => {
      const a = grid[i][j]
      const b = grid[k][l]
      borders.push(...a.toArray(), ...b.toArray())
      const start = positions.length / 3
      const lowA = a.clone().addScaledVector(downs[i], 2)
      const lowB = b.clone().addScaledVector(downs[k], 2)
      positions.push(
        ...a.toArray(),
        ...b.toArray(),
        ...lowA.toArray(),
        ...lowB.toArray()
      )
      shades.push(...rgb[i], ...rgb[k], ...rgb[i], ...rgb[k])
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
    }
    for (let i = 0; i < grid.length - 1; i++) {
      edge(i, 0, i + 1, 0)
      edge(i + 1, width - 1, i, width - 1)
    }
    for (let j = 0; j < width - 1; j++) {
      edge(0, j + 1, 0, j)
      edge(grid.length - 1, j, grid.length - 1, j + 1)
    }
  }
  for (const block of track.blocks) {
    const surface = blockSurface(block, 6)
    if (!surface) continue
    const color = blockColor(surface, points, colors)
    addGrid(
      surface.map((row) =>
        row.map((p) => new THREE.Vector3(...p).addScaledVector(down, 0.4))
      ),
      surface.map(() => down),
      surface.map(() => color)
    )
  }
  // Strips follow the line, so their positions are points of it
  const colorAt = new Map(
    points.map(([x, y, z], i) => [`${x},${y},${z}`, colors[i]])
  )
  for (const strip of track.strips) {
    const samples = strip.filter(
      (p, i) =>
        !i ||
        new THREE.Vector3(...p.slice(0, 3)).distanceToSquared(
          new THREE.Vector3(...strip[i - 1].slice(0, 3))
        ) > 1e-10
    )
    if (samples.length < 2) continue
    const grid: THREE.Vector3[][] = []
    const downs: THREE.Vector3[] = []
    for (let i = 0; i < samples.length; i++) {
      const p = new THREE.Vector3(...samples[i].slice(0, 3))
      const before = new THREE.Vector3(
        ...samples[Math.max(0, i - 1)].slice(0, 3)
      )
      const after = new THREE.Vector3(
        ...samples[Math.min(samples.length - 1, i + 1)].slice(0, 3)
      )
      const direction = after.sub(before)
      if (direction.lengthSq() < 1e-10)
        direction.copy(p).sub(new THREE.Vector3(...samples[i - 1].slice(0, 3)))
      direction.normalize()
      const up = new THREE.Vector3(...samples[i].slice(3, 6)).normalize()
      const across = new THREE.Vector3().crossVectors(direction, up)
      if (across.lengthSq() < 1e-10) {
        up.set(
          0,
          Math.abs(direction.y) < 0.9 ? 1 : 0,
          Math.abs(direction.y) < 0.9 ? 0 : 1
        )
        across.crossVectors(direction, up)
      }
      across.normalize()
      up.crossVectors(across, direction).normalize()
      downs.push(up.clone().negate())
      // A tiny separation keeps inferred ribbons from flickering against blocks.
      p.addScaledVector(up, -0.38)
      grid.push([
        p.clone().addScaledVector(across, ROAD_HALF_WIDTH * 0.6),
        p.clone().addScaledVector(across, -ROAD_HALF_WIDTH * 0.6),
      ])
    }
    const own = samples.map(([x, y, z]) => colorAt.get(`${x},${y},${z}`))
    let color = own.find(Boolean) ?? UNKNOWN
    addGrid(
      grid,
      downs,
      own.map((c) => (color = c ?? color))
    )
  }
  const surface = new THREE.BufferGeometry()
  surface.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  )
  surface.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  const outline = new THREE.BufferGeometry()
  outline.setAttribute("position", new THREE.Float32BufferAttribute(borders, 3))
  return { surface, outline }
}
