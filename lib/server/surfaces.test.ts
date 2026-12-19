import { describe, expect, it } from "vitest"

import type { Sample } from "@/lib/server/gbx"
import { surfaceRuns } from "@/lib/server/surfaces"

const drive = (count: number, ...materials: number[]): Sample[] =>
  Array.from({ length: count }, (_, i) => ({
    time: i * 50,
    x: 0,
    y: 0,
    z: 0,
    speed: 100,
    up: [0, 1, 0] as Sample["up"],
    onGround: materials.length > 0,
    materials: materials.length > 1 ? materials : Array(4).fill(materials[0]),
  }))

describe("surface runs", () => {
  it("groups samples by surface, with jumps in between", () => {
    const run = [...drive(5, 16), ...drive(4), ...drive(6, 6), ...drive(3, 99)]
    expect(surfaceRuns(run)).toEqual([
      ["asphalt", 5],
      ["air", 4],
      ["dirt", 6],
      ["other", 3],
    ])
  })

  it("takes the surface that two wheels share", () => {
    expect(surfaceRuns(drive(3, 16, 6, 76, 76))).toEqual([["grass", 3]])
    expect(surfaceRuns(drive(3, 2, 76, 16, 6))).toEqual([["grass", 3]])
  })

  it("absorbs flickers but keeps every sample", () => {
    const run = [
      ...drive(1, 22),
      ...drive(5, 16),
      ...drive(2, 6),
      ...drive(4, 16),
    ]
    expect(surfaceRuns(run)).toEqual([["asphalt", 12]])
    expect(surfaceRuns(drive(1, 6))).toEqual([["dirt", 1]])
    expect(surfaceRuns([])).toEqual([])
  })
})
