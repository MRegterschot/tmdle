import { describe, expect, it } from "vitest"
import { buildTrack } from "@/lib/server/track"
import type { Sample } from "@/lib/server/gbx"

const run = (y = -62, onGround = true): Sample[] =>
  [8, 12, 16, 20, 24].map((z, time) => ({
    time: time * 50,
    x: 48,
    y,
    z,
    speed: 100,
    onGround,
    up: [0, 0.6, 0.8],
    materials: [0, 0, 0, 0],
  }))
const blocks = [1, 2].map((x) => ({
  name: "RoadTechStraight",
  x,
  y: 0,
  z: 0,
  turns: 0,
}))

describe("driven track", () => {
  it("includes only the touched straight, relative to the run start", () => {
    expect(buildTrack({ size: [32, 32, 32], blocks }, run())).toEqual({
      blocks: [["RoadTechStraight", -16, 0, -8, 0]],
      strips: [],
    })
  })

  it("makes a relative strip with the roof direction where blocks are missing", () => {
    expect(buildTrack({ size: [32, 32, 32], blocks: [] }, run())).toEqual({
      blocks: [],
      strips: [
        [
          [0, 0, 0, 0, 0.6, 0.8],
          [0, 0, 8, 0, 0.6, 0.8],
          [0, 0, 16, 0, 0.6, 0.8],
        ],
      ],
    })
  })

  it("leaves airborne samples out", () => {
    expect(buildTrack({ size: [32, 32, 32], blocks }, run(-62, false))).toEqual(
      { blocks: [], strips: [] }
    )
  })

  it.each([-118, -38])("finds the ground at %i on a large map", (y) => {
    expect(buildTrack({ size: [64, 32, 64], blocks }, run(y))).toEqual({
      blocks: [["RoadTechStraight", -16, 0, -8, 0]],
      strips: [],
    })
  })
})
