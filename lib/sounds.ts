import type { medalFor, Rarity } from "@/lib/scoring"
import { categoryTier } from "@/lib/share"

// Every sound is synthesized with Web Audio, so there are no files to load.

type Medal = ReturnType<typeof medalFor>

const MUTED_KEY = "tmdle:muted"
const VOLUME = 0.6
const RARITY_ORDER: Rarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
]

interface Engine {
  ctx: AudioContext
  bus: AudioNode
  master: GainNode
  noise: AudioBuffer
}

let engine: Engine | null = null
let muted: boolean | null = null
const listeners = new Set<() => void>()

function loadMuted() {
  try {
    return window.localStorage.getItem(MUTED_KEY) === "1"
  } catch {
    return false
  }
}

// useSyncExternalStore adapter for the mute preference
export const mutedStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => (muted ??= loadMuted()),
  getServerSnapshot: () => false,
}

export function setMuted(next: boolean) {
  muted = next
  try {
    window.localStorage.setItem(MUTED_KEY, next ? "1" : "0")
  } catch {
    // Storage blocked: the choice lasts until the page reloads
  }
  if (engine)
    engine.master.gain.setTargetAtTime(
      next ? 0 : VOLUME,
      engine.ctx.currentTime,
      0.02
    )
  listeners.forEach((l) => l())
  if (!next) unlock(() => coin(scale(7)))
}

function createEngine(): Engine {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = mutedStore.getSnapshot() ? 0 : VOLUME
  master.connect(ctx.destination)

  // Keeps stacked sounds from clipping
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.ratio.value = 12
  limiter.attack.value = 0.002
  limiter.connect(master)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  noise.getChannelData(0).forEach((_, i, data) => {
    data[i] = Math.random() * 2 - 1
  })

  // Decaying noise is a cheap impulse response for a big room
  const impulse = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate)
  for (const channel of [0, 1])
    impulse.getChannelData(channel).forEach((_, i, data) => {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
    })
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse
  const wet = ctx.createGain()
  wet.gain.value = 0.3

  const bus = ctx.createGain()
  bus.connect(limiter)
  bus.connect(reverb).connect(wet).connect(limiter)
  return { ctx, bus, master, noise }
}

// Browsers only start audio from a user gesture, so call this in a click handler.
function unlock(play: () => void) {
  try {
    engine ??= createEngine()
    engine.ctx.resume().then(play, () => {})
  } catch {
    // No Web Audio: the game just stays silent
  }
}

// Null while audio is locked, so sounds don't pile up and burst out later
const running = () => (engine?.ctx.state === "running" ? engine : null)

interface Voice {
  at?: number
  dur: number
  gain: number
}

// Plays a source through a quick attack and exponential decay.
function envelope(
  { ctx, bus }: Engine,
  source: AudioScheduledSourceNode,
  filter: BiquadFilterNode,
  { at = 0, dur, gain }: Voice
) {
  const start = ctx.currentTime + at
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.006)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  source.connect(filter).connect(amp).connect(bus)
  source.start(start)
  source.stop(start + dur)
}

interface Tone extends Voice {
  freq: number
  // Glide to this frequency over the duration
  to?: number
  type?: OscillatorType
  cutoff?: number
}

function tone({
  freq,
  to,
  type = "triangle",
  cutoff = 12_000,
  ...voice
}: Tone) {
  const e = running()
  if (!e) return
  const start = e.ctx.currentTime + (voice.at ?? 0)
  const osc = e.ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + voice.dur)
  const filter = e.ctx.createBiquadFilter()
  filter.frequency.value = cutoff
  envelope(e, osc, filter, voice)
}

interface Noise extends Voice {
  from: number
  to?: number
  filter?: BiquadFilterType
}

function noise({ from, to, filter: type = "bandpass", ...voice }: Noise) {
  const e = running()
  if (!e) return
  const start = e.ctx.currentTime + (voice.at ?? 0)
  const source = e.ctx.createBufferSource()
  source.buffer = e.noise
  source.loop = true
  const filter = e.ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(from, start)
  if (to) filter.frequency.exponentialRampToValueAtTime(to, start + voice.dur)
  envelope(e, source, filter, voice)
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)

// Step n of C major pentatonic from C4; everything in this key sounds good overlapping
const scale = (n: number) =>
  midi(60 + 12 * Math.floor(n / 5) + [0, 2, 4, 7, 9][n % 5])

function coin(freq: number, at = 0, gain = 0.25) {
  tone({ freq, at, dur: 0.09, gain, type: "square", cutoff: 5000 })
  tone({
    freq: freq * 1.5,
    at: at + 0.07,
    dur: 0.4,
    gain,
    type: "square",
    cutoff: 5000,
  })
}

function sparkle(notes: number, at = 0, gain = 0.14) {
  for (let i = 0; i < notes; i++)
    tone({
      freq: scale(10 + i),
      at: at + i * 0.045,
      dur: 0.35,
      gain,
      type: "sine",
    })
}

function coinShower(count: number, at: number) {
  for (let i = 0; i < count; i++)
    coin(
      scale(10 + Math.floor(Math.random() * 8)),
      at + i * 0.06 + Math.random() * 0.03,
      0.07
    )
}

function boom(at = 0, gain = 0.9) {
  tone({ freq: 160, to: 38, at, dur: 0.7, gain, type: "sine" })
  noise({ from: 9000, to: 1200, at, dur: 0.9, gain: gain * 0.3 })
}

// Detuned saws through a low-pass: cheap brass
function brass(notes: number[], at: number, dur: number, gain = 0.13) {
  for (const n of notes)
    for (const detune of [0.997, 1.003])
      tone({
        freq: midi(n) * detune,
        at,
        dur,
        gain,
        type: "sawtooth",
        cutoff: 2600,
      })
}

// Pulling the lever. Must be called from the click itself.
export function playLever() {
  unlock(() => {
    tone({
      freq: 220,
      to: 70,
      dur: 0.12,
      gain: 0.6,
      type: "square",
      cutoff: 900,
    })
    noise({ from: 2500, dur: 0.05, gain: 0.5 })
    tone({ freq: 180, to: 1400, at: 0.08, dur: 0.4, gain: 0.2 })
    noise({ from: 400, to: 6000, at: 0.08, dur: 0.45, gain: 0.25 })
  })
}

// Tension that swells for the whole spin; returns a function that cuts it off.
export function startRiser(seconds: number) {
  const e = running()
  if (!e) return () => {}
  const { ctx, bus } = e
  const now = ctx.currentTime
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.001, now)
  amp.gain.exponentialRampToValueAtTime(0.16, now + seconds)
  const filter = ctx.createBiquadFilter()
  filter.frequency.setValueAtTime(200, now)
  filter.frequency.exponentialRampToValueAtTime(4000, now + seconds)
  filter.connect(amp).connect(bus)
  const voices = [0.995, 1.005].map((detune) => {
    const osc = ctx.createOscillator()
    osc.type = "sawtooth"
    osc.frequency.setValueAtTime(midi(36) * detune, now)
    osc.frequency.exponentialRampToValueAtTime(midi(60) * detune, now + seconds)
    osc.connect(filter)
    osc.start()
    return osc
  })
  return () => {
    amp.gain.cancelScheduledValues(ctx.currentTime)
    amp.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
    voices.forEach((v) => v.stop(ctx.currentTime + 0.1))
  }
}

// One reel click; progress (0 to 1) pushes the pitch up.
export function playTick(index: number, progress: number) {
  noise({ from: 4500, dur: 0.03, gain: 0.45 })
  tone({
    freq: scale((index % 3) + Math.floor(progress * 10)),
    dur: 0.12 + progress * 0.2,
    gain: 0.2 + progress * 0.12,
    type: "square",
    cutoff: 3500,
  })
}

export function playLand() {
  boom()
  brass([48, 60, 64, 67, 72], 0, 1.1)
  sparkle(10, 0.08)
}

// Soft mallet hit with a bright overtone
function marimba(freq: number, at = 0, gain = 0.28) {
  tone({ freq, at, dur: 0.35, gain, type: "sine" })
  tone({ freq: freq * 4, at, dur: 0.08, gain: gain * 0.4, type: "sine" })
}

// One sound per points tier, from a thud to a jackpot; each takes the category's root note.
const CATEGORY_SOUNDS: ((root: number) => void)[] = [
  // Sad bonk
  () => {
    tone({ freq: 190, to: 70, dur: 0.28, gain: 0.5, cutoff: 900 })
    noise({ from: 300, dur: 0.06, gain: 0.4 })
  },
  // Wood block knocks
  (root) => {
    tone({ freq: scale(root + 5), dur: 0.06, gain: 0.5, type: "sine" })
    tone({ freq: scale(root + 3), at: 0.1, dur: 0.07, gain: 0.5, type: "sine" })
  },
  // Friendly marimba
  (root) => [0, 2].forEach((n, i) => marimba(scale(root + n), i * 0.1)),
  // Coin
  (root) => coin(scale(root + 2), 0, 0.42),
  // Power-up: two quick climbing runs
  (root) => {
    for (let i = 0; i < 8; i++)
      tone({
        freq: scale(root + (i % 4) * 2 + (i > 3 ? 3 : 0)),
        at: i * 0.045,
        dur: 0.14,
        gain: 0.36,
        type: "square",
        cutoff: 5000,
      })
    sparkle(6, 0.36)
  },
  // Jackpot: ringing bell, chord and spilling coins
  (root) => {
    boom(0, 0.6)
    brass([60, 64, 67, 72], 0, 0.6)
    for (let i = 0; i < 12; i++)
      tone({
        freq: scale(root + 7 + (i % 2) * 2),
        at: i * 0.05,
        dur: 0.16,
        gain: 0.2,
        type: "square",
        cutoff: 7000,
      })
    coinShower(8, 0.2)
  },
]

// The tier picks the sound, the category raises its pitch and the points add counter ticks.
export function playCategory(index: number, points: number) {
  const tier = categoryTier(points)
  CATEGORY_SOUNDS[tier](index + 3)
  if (tier === 0) return
  for (let i = 1; i <= Math.round(points / 100); i++)
    tone({
      freq: scale(index + 3 + i),
      at: 0.1 + i * 0.04,
      dur: 0.07,
      gain: 0.08,
    })
}

export function playBadge(rarity: Rarity) {
  const level = RARITY_ORDER.indexOf(rarity)
  noise({ from: 1500, to: 8000, dur: 0.12, gain: 0.25 })
  const notes = 3 + level
  for (let i = 0; i < notes; i++)
    tone({
      freq: scale(5 + level + i * 2),
      at: i * 0.055,
      dur: 0.45,
      gain: 0.2,
      type: "square",
      cutoff: 5000,
    })
  if (level >= 2) sparkle(4 + level * 2, notes * 0.055)
  if (level >= 3) {
    boom(0, 0.6)
    brass([60, 64, 67, 72], 0, 0.8)
  }
  if (level === 4) coinShower(12, 0.2)
}

function sadTrombone(at: number) {
  ;[58, 57, 56].forEach((n, i) => brass([n], at + i * 0.32, 0.36, 0.22))
  for (const detune of [0.995, 1.005])
    tone({
      freq: midi(55) * detune,
      to: midi(50),
      at: at + 0.96,
      dur: 1.1,
      gain: 0.25,
      type: "sawtooth",
      cutoff: 1600,
    })
}

// The classic bVI, bVII, I victory cadence; returns when the final chord lands.
function victoryCadence(at: number) {
  brass([44, 60, 63, 68], at, 0.45)
  brass([46, 62, 65, 70], at + 0.4, 0.45)
  brass([48, 60, 64, 67, 72], at + 0.8, 2)
  for (const t of [0, 0.4, 0.8]) boom(at + t, 0.5)
  return at + 0.8
}

const MEDAL_TUNES: Record<NonNullable<Medal>["id"], (at: number) => void> = {
  // A modest ta-daa
  bronze: (at) => {
    brass([55, 59, 62], at, 0.14)
    brass([48, 60, 64, 67], at + 0.17, 0.9)
    marimba(midi(72), at + 0.17)
  },
  // Bugle call
  silver: (at) => {
    ;[55, 60, 64, 67, 64].forEach((n, i) =>
      brass([n, n + 12], at + i * 0.13, 0.18)
    )
    brass([48, 60, 64, 67, 72], at + 0.65, 1.2)
    sparkle(8, at + 0.7)
  },
  // Ta-ta-ta-taaa with a payout
  gold: (at) => {
    for (const i of [0, 1, 2]) brass([55, 60, 64, 67], at + i * 0.12, 0.13)
    brass([48, 60, 64, 67, 72], at + 0.4, 1.6)
    boom(at + 0.4, 0.7)
    sparkle(10, at + 0.5)
    coinShower(14, at + 0.6)
  },
  // Victory cadence under a running lead
  author: (at) => {
    const end = victoryCadence(at)
    for (let i = 0; i < 8; i++) coin(scale(5 + i), at + i * 0.1, 0.12)
    sparkle(12, end + 0.1)
    coinShower(20, end + 0.3)
  },
  // Drum roll, cadence, then fireworks over raining coins
  champion: (at) => {
    for (let i = 0; i < 16; i++)
      noise({
        from: 1800,
        at: at + i * 0.045,
        dur: 0.07,
        gain: 0.1 + i * 0.025,
      })
    const end = victoryCadence(at + 0.75)
    ;[72, 76, 79, 84, 79, 84].forEach((n, i) =>
      brass([n, n - 12], end + 0.5 + i * 0.14, i === 5 ? 1.6 : 0.18)
    )
    brass([48, 55, 60, 64, 67], end + 1.2, 2.2)
    for (const t of [1.2, 1.7, 2.1, 2.6]) {
      boom(end + t, 0.6)
      sparkle(9, end + t + 0.08)
    }
    coinShower(45, end + 0.4)
  },
}

// Closing tune for the medal, or a sad trombone without one.
export function playFinale(medal: Medal) {
  // Let the last reveal and the point counter finish first
  const at = 0.5
  if (medal) MEDAL_TUNES[medal.id](at)
  else sadTrombone(at)
}
