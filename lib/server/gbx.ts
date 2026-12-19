import { inflateSync } from "node:zlib"

// Reads car positions from Trackmania 2020 .Gbx files (replays and ghosts).

const RECORD_CHUNK = 0x0911f000
const VEHICLE_CLASS = 0x0a018000
const MAX_SIZE = 64 * 1024 * 1024

export interface Sample {
  // Milliseconds since the start of the recording
  time: number
  // Metres; Y is up and the axes are right-handed
  x: number
  y: number
  z: number
  // km/h
  speed: number
  onGround: boolean
  // Direction of the car's roof
  up: [x: number, y: number, z: number]
  // Material ID under each wheel; in the air, the last one touched
  materials: number[]
}

// LZO1X decompression
function lzoDecompress(src: Buffer, size: number) {
  if (size > MAX_SIZE) throw new Error("GBX body is too large")
  const out = Buffer.alloc(size)
  let i = 0
  let o = 0

  const extended = (base: number) => {
    let value = base
    while (src[i] === 0) {
      value += 255
      i++
    }
    return value + src[i++]
  }
  const literals = (count: number) => {
    if (i + count > src.length || o + count > size)
      throw new Error("Corrupt LZO data")
    src.copy(out, o, i, i + count)
    i += count
    o += count
  }
  // Byte by byte, because a match may overlap its own output
  const match = (distance: number, length: number) => {
    if (distance > o || o + length > size) throw new Error("Corrupt LZO data")
    for (const end = o + length; o < end; o++) out[o] = out[o - distance]
  }

  // Literals copied by the previous instruction; 4 means a long run
  let state = 0
  if (src[0] > 17) {
    const count = src[i++] - 17
    literals(count)
    state = Math.min(count, 4)
  }
  for (;;) {
    if (i >= src.length) throw new Error("Corrupt LZO data")
    const op = src[i++]
    let trailing: number
    if (op >= 64) {
      trailing = op & 3
      match((src[i++] << 3) + ((op >> 2) & 7) + 1, (op >> 5) + 1)
    } else if (op >= 16) {
      const near = op >= 32
      const mask = near ? 31 : 7
      const length = (op & mask || extended(mask)) + 2
      const word = src.readUInt16LE(i)
      i += 2
      trailing = word & 3
      const distance = (near ? 1 : (op & 8) << 11) + (word >> 2)
      if (distance === 0) break
      match(near ? distance : distance + 16384, length)
    } else if (state === 0) {
      literals((op || extended(15)) + 3)
      state = 4
      continue
    } else {
      trailing = op & 3
      const distance = (op >> 2) + (src[i++] << 2) + 1
      if (state === 4) match(distance + 2048, 3)
      else match(distance, 2)
    }
    literals(trailing)
    state = trailing
  }
  if (o !== size) throw new Error("Corrupt LZO data")
  return out
}

export function readBody(file: Buffer) {
  if (file.toString("latin1", 0, 3) !== "GBX" || file[5] !== 0x42)
    throw new Error("Not a binary GBX file")
  const compressed = file[7] === 0x43
  let p = 13
  p += 4 + file.readUInt32LE(p) // Header data
  p += 4 // Node count
  if (file.readUInt32LE(p) !== 0)
    throw new Error("GBX files with external references aren't supported")
  p += 4
  if (!compressed) return file.subarray(p)
  const size = file.readUInt32LE(p)
  const length = file.readUInt32LE(p + 4)
  return lzoDecompress(file.subarray(p + 8, p + 8 + length), size)
}

// The rotation is an angle around an axis, given by its heading and pitch
function readUp(raw: Buffer): Sample["up"] {
  const angle = (raw.readUInt16LE(59) / 0xffff) * Math.PI
  const heading = (raw.readInt16LE(61) / 0x7fff) * Math.PI
  const pitch = ((raw.readInt16LE(63) / 0x7fff) * Math.PI) / 2
  const sin = Math.sin(angle)
  const x = sin * Math.cos(pitch) * Math.cos(heading)
  const y = sin * Math.cos(pitch) * Math.sin(heading)
  const z = sin * Math.sin(pitch)
  const w = Math.cos(angle)
  return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]
}

function parseRecord(data: Buffer, version: number) {
  let p = 0
  const int = () => {
    p += 4
    return data.readInt32LE(p - 4)
  }
  const byte = () => data.readUInt8(p++)
  const bytes = () => {
    const length = int()
    if (length < 0 || p + length > data.length)
      throw new Error("Corrupt record data")
    p += length
    return data.subarray(p - length, p)
  }

  p += 8 // Start and end time
  const classes: number[] = []
  for (let n = int(); n > 0; n--) {
    classes.push(int() >>> 0)
    p += 12
    bytes()
    p += 4
  }
  for (let n = int(); n > 0; n--) p += version >= 4 ? 12 : 8

  const vehicles: Sample[][] = []
  let more = byte()
  while (more) {
    const classId = classes[int()]
    p += version >= 6 ? 16 : 12

    const rows: [time: number, raw: Buffer][] = []
    if (version < 11) {
      while (byte()) rows.push([int(), bytes()])
    } else {
      // Stored per byte column, each value a delta from the previous sample
      const count = int()
      const size = count ? int() : 0
      if (count < 0 || size < 0 || count * (size + 4) > data.length - p)
        throw new Error("Corrupt record data")
      let time = 0
      for (let i = 0; i < count; i++)
        rows.push([(time += int()), Buffer.alloc(size)])
      for (let column = 0; column < size; column++) {
        let value = 0
        for (const [, raw] of rows) raw[column] = value = (value + byte()) & 255
      }
    }

    if (classId === VEHICLE_CLASS)
      vehicles.push(
        rows.map(([time, raw]) => ({
          time,
          x: raw.readFloatLE(47),
          y: raw.readFloatLE(51),
          z: raw.readFloatLE(55),
          speed: Math.exp(raw.readInt16LE(65) / 1000) * 3.6,
          up: readUp(raw),
          onGround: (raw[89] & 1) === 1,
          materials: [raw[24], raw[26], raw[28], raw[30]],
        }))
      )

    more = byte()
    if (version >= 2)
      while (byte()) {
        p += 8
        bytes()
      }
  }
  return vehicles
}

// Every recorded car in the file. Record data is found by its chunk ID, which
// avoids parsing the whole node graph.
export function readVehicles(file: Buffer): Sample[][] {
  const body = readBody(file)
  const marker = Buffer.alloc(4)
  marker.writeUInt32LE(RECORD_CHUNK)

  const vehicles: Sample[][] = []
  for (
    let p = body.indexOf(marker);
    p >= 0 && p + 16 <= body.length;
    p = body.indexOf(marker, p + 4)
  ) {
    const version = body.readUInt32LE(p + 4)
    const size = body.readUInt32LE(p + 8)
    const end = p + 16 + body.readUInt32LE(p + 12)
    if (version < 5 || version > 30 || size > MAX_SIZE || end > body.length)
      continue
    let data: Buffer
    try {
      data = inflateSync(body.subarray(p + 16, end), { maxOutputLength: size })
    } catch {
      // The marker bytes can also occur by chance
      continue
    }
    vehicles.push(...parseRecord(data, version))
  }
  return vehicles
}
