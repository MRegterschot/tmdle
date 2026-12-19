import { describe, expect, it } from "vitest"
import { readMapBlocks } from "@/lib/server/map"

const int = (n: number) => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n)
  return b
}
const text = (s: string) =>
  Buffer.concat([int(Buffer.byteLength(s)), Buffer.from(s)])
const name = (s: string) => Buffer.concat([int(0x40000000), text(s)])
const ref = (n: number) => int(0x40000000 | n)
const block = (n: Buffer, flags = 0, extra = Buffer.alloc(0)) =>
  Buffer.concat([n, Buffer.from([5, 3, 4, 6]), int(flags), extra])
const file = (body: Buffer) => {
  const header = Buffer.alloc(25)
  header.write("GBX")
  header[5] = 0x42
  header[7] = 0x55
  return Buffer.concat([header, body])
}
const map = (
  blocks: Buffer[],
  count = blocks.length,
  ghost = Buffer.alloc(0)
) =>
  file(
    Buffer.concat([
      int(0x0304300d),
      int(3),
      name("uid"),
      name("Stadium"),
      name("author"),
      int(0x03043011),
      int(0xffffffff),
      ghost,
      int(0x0304301f),
      ref(1),
      ref(2),
      ref(3),
      text("map"),
      ref(1),
      ref(2),
      ref(3),
      int(32),
      int(32),
      int(32),
      int(0),
      int(6),
      int(count),
      ...blocks,
      int(0),
    ])
  )

describe("map blocks", () => {
  it("resolves names, rotation and the grid offset, including extra blocks", () => {
    const result = readMapBlocks(
      map([block(name("RoadTechStraight")), block(ref(4))], 1)
    )
    expect(result.size).toEqual([32, 32, 32])
    expect(result.blocks).toEqual(
      Array(2).fill({ name: "RoadTechStraight", turns: 1, x: 2, y: 4, z: 5 })
    )
  })

  it("does not count null blocks and leaves free blocks out", () => {
    const result = readMapBlocks(
      map(
        [
          block(name("RoadTechStraight"), 0xffffffff),
          block(ref(4), 0x20000000),
          block(ref(4)),
        ],
        2
      )
    )
    expect(result.blocks).toHaveLength(1)
    expect(result.blocks[0].name).toBe("RoadTechStraight")
  })

  it("reads skin and waypoint nodes only on their first reference", () => {
    const end = int(0xfacade01)
    const first = Buffer.concat([
      ref(1),
      int(7),
      int(123),
      end,
      int(8),
      int(456),
      end,
    ])
    const again = Buffer.concat([ref(1), int(7), int(8)])
    expect(
      readMapBlocks(
        map([
          block(name("RoadTechStraight"), 0x108000, first),
          block(ref(4), 0x108000, again),
        ])
      ).blocks
    ).toHaveLength(2)
  })

  it("counts names declared by an embedded ghost", () => {
    expect(
      readMapBlocks(map([block(ref(4))], 1, name("RoadTechStraight"))).blocks[0]
        .name
    ).toBe("RoadTechStraight")
  })

  it("rejects a non-map GBX", () => {
    expect(() => readMapBlocks(file(int(0x0911f000)))).toThrow(
      "Not a Trackmania 2020 map"
    )
  })
})
