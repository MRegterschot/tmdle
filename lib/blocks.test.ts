import { describe, expect, it } from "vitest"
import { blockSurface } from "@/lib/blocks"

const surface = (name: string, turns = 0, x = 0, z = 0) =>
  blockSurface([name, x, 0, z, turns], 2)!

describe("block surfaces", () => {
  it("runs straight down the centre with a flat driving surface", () => {
    const rows = surface("RoadTechStraight")
    expect(rows.map((row) => row[1])).toEqual([
      [16, 0, 0],
      [16, 0, 16],
      [16, 0, 32],
    ])
  })

  it("joins Curve2 to adjacent straights at both ends", () => {
    const curve = surface("RoadTechCurve2")
    expect(curve[0][2]).toEqual(surface("RoadTechStraight", 1, -32, 0)[0][1])
    const exit = curve.at(-1)![2]
    const entry = surface("RoadTechStraight", 0, 32, 64)[0][1]
    exit.forEach((value, i) => expect(value).toBeCloseTo(entry[i]))
  })

  it("raises a slope from its low end to its high end", () => {
    const rows = surface("RoadTechSlopeStraight")
    expect(rows[0][1][1]).toBe(0)
    expect(rows.at(-1)![1][1]).toBe(8)
    expect(rows[1][1][1]).toBe(4)
  })

  it("rotates a 1 by 2 footprint by quarter turns", () => {
    const ends = [0, 1, 2, 3].map((turns) => {
      const rows = surface("RoadTechStraightX2", turns)
      return [rows[0][1], rows.at(-1)![1]]
    })
    expect(ends).toEqual([
      [
        [16, 0, 0],
        [16, 0, 64],
      ],
      [
        [64, 0, 16],
        [0, 0, 16],
      ],
      [
        [16, 0, 64],
        [16, 0, 0],
      ],
      [
        [0, 0, 16],
        [64, 0, 16],
      ],
    ])
  })

  it("returns null for unknown names", () => {
    expect(blockSurface(["Unknown", 0, 0, 0, 0], 2)).toBeNull()
    expect(blockSurface(["RoadTechUnknown", 0, 0, 0, 0], 2)).toBeNull()
  })
})
