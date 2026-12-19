import { deflateSync } from "node:zlib"
import { describe, expect, it } from "vitest"

import { readVehicles } from "@/lib/server/gbx"

const int = (value: number) => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(value)
  return b
}
const byte = (value: number) => Buffer.from([value])
const blob = (b: Buffer) => Buffer.concat([int(b.length), b])
const sample = (x: number, angle = 0) => {
  const b = Buffer.alloc(67)
  b.writeFloatLE(x, 47)
  b.writeFloatLE(x + 1, 51)
  b.writeFloatLE(-x, 55)
  b.writeInt16LE(1000, 65)
  b.writeUInt16LE(angle, 59)
  return b
}
const record = (version: number, angle = 0) => {
  const classes = [0x0a018000, 123]
  const parts = [Buffer.alloc(8), int(classes.length)]
  for (const id of classes)
    parts.push(int(id), Buffer.alloc(12), blob(Buffer.alloc(0)), int(0))
  parts.push(int(0), byte(1))
  for (const classIndex of [0, 1, 0]) {
    const rows = [sample(1 + classIndex, angle), sample(3 + classIndex, angle)]
    parts.push(int(classIndex), Buffer.alloc(16))
    if (version === 10) {
      rows.forEach((row, i) => parts.push(byte(1), int(i * 50), blob(row)))
      parts.push(byte(0))
    } else {
      parts.push(int(2), int(67), int(0), int(50))
      for (let column = 0; column < 67; column++)
        parts.push(
          byte(rows[0][column]),
          byte((rows[1][column] - rows[0][column]) & 255)
        )
    }
    parts.push(byte(1), byte(0))
  }
  parts[parts.length - 2] = byte(0)
  const raw = Buffer.concat(parts)
  const compressed = deflateSync(raw)
  return Buffer.concat([
    int(0x0911f000),
    int(version),
    int(raw.length),
    blob(compressed),
  ])
}
const file = (body: Buffer, size?: number) => {
  const header = Buffer.alloc(25)
  header.write("GBX")
  header[5] = 0x42
  header[7] = size === undefined ? 0x55 : 0x43
  return Buffer.concat([
    header,
    ...(size === undefined ? [] : [int(size), int(body.length)]),
    body,
  ])
}

describe("GBX vehicles", () => {
  it.each([10, 11])(
    "reads version %i and ignores other entity classes",
    (version) => {
      const vehicles = readVehicles(file(record(version)))
      expect(vehicles).toHaveLength(2)
      for (const vehicle of vehicles) {
        expect(vehicle.map(({ time, x, y, z }) => ({ time, x, y, z }))).toEqual(
          [
            { time: 0, x: 1, y: 2, z: -1 },
            { time: 50, x: 3, y: 4, z: -3 },
          ]
        )
        expect(vehicle[0].speed).toBeCloseTo(Math.E * 3.6)
      }
    }
  )

  it("skips a chance marker with non-zlib data", () => {
    const chance = Buffer.concat([
      int(0x0911f000),
      int(10),
      int(4),
      blob(Buffer.from("nope")),
    ])
    expect(
      readVehicles(file(Buffer.concat([chance, record(10)])))
    ).toHaveLength(2)
  })

  it("reads an LZO1X literal run followed by an overlapping distance-one match", () => {
    const literal = Buffer.concat([record(10), Buffer.alloc(1)])
    expect(literal.length).toBeLessThan(239)
    // Initial literal count, M2 length eight at distance one, then EOF.
    const compressed = Buffer.concat([
      byte(17 + literal.length),
      literal,
      Buffer.from([0xe0, 0, 0x11, 0, 0]),
    ])
    expect(readVehicles(file(compressed, literal.length + 8))).toEqual(
      readVehicles(file(record(10)))
    )
  })

  it("rejects non-GBX files and corrupt or truncated LZO", () => {
    expect(() => readVehicles(Buffer.from("not a replay"))).toThrow()
    for (const data of [
      [21, 0],
      [0xe0, 0, 0x11, 0, 0],
      [18, 0, 0x11, 0, 0],
    ]) {
      expect(() => readVehicles(file(Buffer.from(data), 12))).toThrow()
    }
  })
})

it("decodes upright and quarter-turn roof directions", () => {
  expect(readVehicles(file(record(10)))[0][0].up).toEqual([0, 1, 0])
  const up = readVehicles(file(record(10, 0x4000)))[0][0].up
  const expected = [0, 0, 1]
  expected.forEach((value, i) => expect(up[i]).toBeCloseTo(value, 4))
})
