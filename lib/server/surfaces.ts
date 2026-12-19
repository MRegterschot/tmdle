import type { Surface, SurfaceRun } from "@/lib/line"
import type { Sample } from "@/lib/server/gbx"

// The game's material IDs, checked against the blocks under the car on 46 maps
const MATERIALS: Record<number, Surface> = {
  2: "grass",
  3: "ice",
  4: "metal",
  5: "sand",
  6: "dirt",
  14: "wood",
  16: "asphalt",
  21: "snow",
  22: "metal",
  55: "metal",
  74: "ice",
  75: "bump",
  76: "grass",
  77: "plastic",
}
// Shorter runs are mostly seams between blocks
const MIN_SAMPLES = 3

// The surface two or more wheels agree on
function surfaceOf({ onGround, materials }: Sample): Surface {
  if (!onGround) return "air"
  const surfaces = materials.map((id) => MATERIALS[id] ?? "other")
  return surfaces.find((s, i) => surfaces.indexOf(s, i + 1) >= 0) ?? surfaces[0]
}

// What the car drove on, as consecutive runs that cover every sample.
export function surfaceRuns(samples: Sample[]): SurfaceRun[] {
  const raw: SurfaceRun[] = []
  for (const sample of samples) {
    const surface = surfaceOf(sample)
    const last = raw.at(-1)
    if (last?.[0] === surface) last[1]++
    else raw.push([surface, 1])
  }
  const runs: SurfaceRun[] = []
  for (const [surface, count] of raw) {
    const last = runs.at(-1)
    if (last && (count < MIN_SAMPLES || last[0] === surface)) last[1] += count
    // A short first run has nothing before it, so it joins the next one
    else if (last && runs.length === 1 && last[1] < MIN_SAMPLES)
      runs[0] = [surface, last[1] + count]
    else runs.push([surface, count])
  }
  return runs
}
