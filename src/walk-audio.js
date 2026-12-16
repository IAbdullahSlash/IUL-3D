import { projectOntoSegment } from './places.js'
import { ambienceZones } from './campus-walk-data.js'

// Campus sound for Walk mode, built entirely from sound synthesised in the
// browser: no audio files are downloaded. Footsteps are short buffers shaped per
// surface (four variations each, played with ±4% rate jitter); four ambience beds
// (avenue, lawn, canteen, indoors) crossfade with the walker's surroundings.

/** The surface under the walker: step, carpet, tile, pavers, asphalt or grass. */
export function sampleSurface(pose, formerHeight, interior, paths) {
  if (Math.abs(pose.y - formerHeight) > .1) return 'step'
  if (interior === 'auditorium') return 'carpet'
  if (interior) return 'tile'
  let surface = 'grass'
  for (const path of paths) {
    const on = path.points.slice(1).some((b, index) => {
      const { point } = projectOntoSegment([pose.x, pose.z], path.points[index], b)
      return Math.hypot(pose.x - point[0], pose.z - point[1]) <= (path.segmentWidths?.[index] ?? path.width) / 2 + .45
    })
    if (!on) continue
    // Walks and the Main avenue are paved in blocks; other drives are asphalt.
    if (path.kind === 'walk' || path.name === 'Main avenue') return 'pavers'
    surface = 'asphalt'
  }
  return surface
}

export function walkCrowdLevel(pose, canteen) {
  const dx = pose.x - canteen.x, dz = pose.z - canteen.z
  const c = Math.cos(canteen.rotation), s = Math.sin(canteen.rotation)
  const x = Math.max(0, Math.abs(c * dx - s * dz) - canteen.w / 2)
  const z = Math.max(0, Math.abs(s * dx + c * dz) - canteen.d / 2)
  const amount = Math.max(0, 1 - Math.hypot(x, z) / 38)
  return amount * amount
}

function rectFalloff(pose, zone, fade) {
  const dx = pose.x - zone.x, dz = pose.z - zone.z
  const c = Math.cos(zone.rotation), s = Math.sin(zone.rotation)
  const x = Math.max(0, Math.abs(c * dx - s * dz) - zone.hw)
  const z = Math.max(0, Math.abs(s * dx + c * dz) - zone.hd)
  return Math.max(0, 1 - Math.hypot(x, z) / fade)
}

function roadFalloff(pose, road, fade) {
  let nearest = Infinity
  for (let i = 1; i < road.points.length; i++) {
    const { point } = projectOntoSegment([pose.x, pose.z], road.points[i - 1], road.points[i])
    nearest = Math.min(nearest, Math.hypot(pose.x - point[0], pose.z - point[1]) - road.halfWidth)
  }
  return Math.max(0, 1 - Math.max(0, nearest) / fade)
}

/** Weights (0–1) of the four ambience beds at `pose`. */
export function ambienceMix(pose, interior, canteen, zones = ambienceZones) {
  const crowd = walkCrowdLevel(pose, canteen)
  if (interior) return { avenue: 0, lawn: 0, canteen: crowd * .35, interior: 1 }
  const lawn = Math.max(0, ...zones.lawns.map(zone => rectFalloff(pose, zone, 18)))
  const traffic = Math.max(0, ...zones.roads.map(road => roadFalloff(pose, road, road.fade)))
  return { avenue: traffic * (1 - .55 * lawn), lawn, canteen: crowd, interior: 0 }
}

const footsteps = {
  asphalt: { length: .16, cutoff: 1500, body: 110, bodyGain: .5, decay: 22, grit: .25, gain: .5 },
  pavers: { length: .14, cutoff: 3200, body: 180, bodyGain: .35, decay: 30, click: .5, gain: .55 },
  grass: { length: .22, cutoff: 900, body: 80, bodyGain: .25, decay: 14, crunch: .8, gain: .62 },
  tile: { length: .16, cutoff: 4500, body: 220, bodyGain: .3, decay: 34, click: .45, ring: 1900, gain: .42 },
  carpet: { length: .14, cutoff: 500, body: 90, bodyGain: .4, decay: 26, gain: .36 },
  step: { length: .18, cutoff: 1200, body: 140, bodyGain: .7, decay: 20, click: .25, gain: .62 },
}
export const footstepSurfaces = Object.keys(footsteps)

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** One footstep for `surface`, as raw samples (pure, so it can be tested). */
export function footstepSamples(surface, variant, sampleRate) {
  const p = footsteps[surface]
  const random = seeded(0x9e37 + variant * 7919 + surface.length * 104729)
  const count = Math.floor(p.length * sampleRate)
  const data = new Float32Array(count)
  const alpha = 1 - Math.exp(-2 * Math.PI * p.cutoff / sampleRate)
  const detune = 1 + (random() - .5) * .12
  let low = 0, previous = 0, burst = 1, peak = 0
  for (let i = 0; i < count; i++) {
    const t = i / sampleRate
    const white = random() * 2 - 1
    low += alpha * (white - low)
    if (p.crunch && i % 64 === 0) burst = random() < .45 ? 1 : .25
    let sample = low * (p.crunch ? burst * (1 + p.crunch) : 1) * (1 + (p.grit ?? 0) * (random() - .5))
    if (p.click && t < .006) sample += (white - previous) * p.click
    sample += Math.sin(2 * Math.PI * p.body * detune * t) * p.bodyGain * Math.exp(-t * p.decay * 1.4)
    if (p.ring) sample += Math.sin(2 * Math.PI * p.ring * detune * t) * .2 * Math.exp(-t * 18)
    previous = white
    sample *= (1 - Math.exp(-t * 400)) * Math.exp(-t * p.decay)
    data[i] = sample
    peak = Math.max(peak, Math.abs(sample))
  }
  for (let i = 0; i < count; i++) data[i] *= .9 / (peak || 1)
  return data
}

// A rider only rings when braking for the visitor on a visible approach.
// Suppress a whole cluster of bikes after the first caption.
export function createBikeNotice() {
  let next = -Infinity
  return (bike, pose, now, visible, show) => {
    if (!bike || now < next || Math.abs(pose.y - bike.y) > 1) return false
    const dx = bike.x - pose.x, dz = bike.z - pose.z
    if (Math.hypot(dx, dz) > 7 || !visible({ ...pose, y: pose.y + 1.5 }, { x: bike.x, y: bike.y + 1, z: bike.z }, .15)) return false
    const right = dx * Math.cos(pose.heading) + dz * Math.sin(pose.heading)
    const ahead = dx * Math.sin(pose.heading) - dz * Math.cos(pose.heading)
    const side = Math.abs(right) > Math.abs(ahead) ? (right > 0 ? 'on your right' : 'on your left')
      : (ahead > 0 ? 'ahead' : 'behind you')
    if (!show('Bike ' + side + ' slowing down.')) return false
    next = now + 8000
    return true
  }
}

export function createWalkAudio(paths, canteen) {
  let context, master, noise, sources, beds
  const steps = {}
  const activeSteps = new Set()
  let enabled = false, playing = false, request = 0, nextChirp = 0
  let previous, stride = 0, surface = null, lastStep = -Infinity

  function loop(filterType, frequency, q = 1) {
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const gain = context.createGain()
    source.buffer = noise
    source.loop = true
    filter.type = filterType
    filter.frequency.value = frequency
    filter.Q.value = q
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(master)
    source.start(0, Math.random() * 2.5)
    sources.push(source)
    return gain
  }

  function init(Audio) {
    context = new Audio()
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    sources = []
    const length = Math.floor(context.sampleRate * 3)
    noise = context.createBuffer(1, length, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.min(1, i / 500, (length - 1 - i) / 500)
    for (const kind of footstepSurfaces) {
      steps[kind] = [0, 1, 2, 3].map(variant => {
        const buffer = context.createBuffer(1, Math.floor(footsteps[kind].length * context.sampleRate), context.sampleRate)
        buffer.copyToChannel(footstepSamples(kind, variant, context.sampleRate), 0)
        return buffer
      })
    }

    // A faint wind under everything, then the four beds.
    const air = loop('lowpass', 460)
    air.gain.value = .05
    beds = {
      avenue: loop('lowpass', 220, .7),
      lawn: loop('bandpass', 3500, .6),
      interior: loop('lowpass', 160, .7),
    }
    // Canteen voices: band-limited noise with a slow rhythm, as before.
    const voices = context.createBufferSource()
    const band = context.createBiquadFilter()
    const rhythm = context.createOscillator()
    const variation = context.createGain()
    const texture = context.createGain()
    beds.canteen = context.createGain()
    beds.canteen.gain.value = 0
    voices.buffer = noise
    voices.loop = true
    band.type = 'bandpass'
    band.frequency.value = 440
    band.Q.value = .72
    rhythm.frequency.value = .83
    texture.gain.value = .66
    variation.gain.value = .28
    rhythm.connect(variation).connect(texture.gain)
    voices.connect(band).connect(texture).connect(beds.canteen).connect(master)
    voices.start(0, 1.1)
    rhythm.start()
    sources.push(voices, rhythm)
  }

  const bedLevels = { avenue: .12, lawn: .06, canteen: .28, interior: .07 }
  // Compares against the last level actually sent to each bed, so small steps
  // add up instead of being skipped one at a time.
  const applied = {}
  function setAmbientZone(next) {
    for (const [bed, level] of Object.entries(next)) {
      if (applied[bed] !== undefined && Math.abs(applied[bed] - level) < .01) continue
      applied[bed] = level
      beds[bed].gain.setTargetAtTime(bedLevels[bed] * level, context.currentTime, .6)
    }
  }

  // Short rising chirps over the lawns.
  function chirp(level) {
    const now = context.currentTime
    const count = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < count; i++) {
      const at = now + i * .11
      const tone = context.createOscillator()
      const envelope = context.createGain()
      const base = 2600 + Math.random() * 900
      tone.frequency.setValueAtTime(base, at)
      tone.frequency.exponentialRampToValueAtTime(base * 1.35, at + .07)
      envelope.gain.setValueAtTime(.0001, at)
      envelope.gain.exponentialRampToValueAtTime(.03 * level, at + .01)
      envelope.gain.exponentialRampToValueAtTime(.0001, at + .08)
      tone.connect(envelope).connect(master)
      tone.onended = () => { tone.disconnect(); envelope.disconnect() }
      tone.start(at)
      tone.stop(at + .09)
    }
  }

  function playStep(kind) {
    const now = context.currentTime
    if (now - lastStep < .15) return
    lastStep = now
    const source = context.createBufferSource()
    const gain = context.createGain()
    const set = steps[kind]
    source.buffer = set[Math.floor(Math.random() * set.length)]
    source.playbackRate.value = .96 + Math.random() * .08
    gain.gain.value = footsteps[kind].gain * (.85 + Math.random() * .3)
    source.connect(gain).connect(master)
    activeSteps.add(source)
    source.onended = () => {
      activeSteps.delete(source)
      source.disconnect()
      gain.disconnect()
    }
    source.start(now)
  }

  function silence() {
    previous = undefined
    stride = 0
    surface = null
    if (!playing || !context) return
    playing = false
    master.gain.setTargetAtTime(0, context.currentTime, .04)
    for (const step of activeSteps) step.stop()
    activeSteps.clear()
  }

  return {
    bikeBell() {
      if (!playing || !enabled || context?.state !== 'running') return
      // A short metallic double tone. The visual cue is always given first.
      const now = context.currentTime
      for (const [frequency, delay] of [[1046, 0], [1568, .08]]) {
        const tone = context.createOscillator(), gain = context.createGain()
        tone.frequency.value = frequency
        gain.gain.setValueAtTime(.0001, now + delay)
        gain.gain.exponentialRampToValueAtTime(.08, now + delay + .008)
        gain.gain.exponentialRampToValueAtTime(.0001, now + delay + .32)
        tone.connect(gain).connect(master)
        tone.onended = () => { tone.disconnect(); gain.disconnect() }
        tone.start(now + delay)
        tone.stop(now + delay + .34)
      }
    },
    // The journal always shows the matching caption, including with sound off.
    checkIn() {
      if (!enabled || !playing || context?.state !== 'running') return
      const tone = context.createOscillator(), gain = context.createGain()
      const now = context.currentTime
      tone.frequency.setValueAtTime(523.25, now)
      tone.frequency.setValueAtTime(659.25, now + .11)
      gain.gain.setValueAtTime(.0001, now)
      gain.gain.exponentialRampToValueAtTime(.08, now + .02)
      gain.gain.exponentialRampToValueAtTime(.0001, now + .36)
      tone.connect(gain).connect(master)
      tone.onended = () => { tone.disconnect(); gain.disconnect() }
      tone.start(now)
      tone.stop(now + .37)
    },
    async setEnabled(next) {
      const id = ++request
      enabled = next
      if (!next) {
        silence()
        return true
      }
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) {
        enabled = false
        return false
      }
      try {
        if (!context) init(Audio)
        await context.resume()
        return true
      } catch {
        if (id === request) enabled = false
        return false
      }
    },
    update(pose, interior, riding, speaking = false) {
      if (!enabled || context?.state !== 'running') return
      if (!playing) {
        playing = true
        master.gain.setTargetAtTime(.32, context.currentTime, .18)
      }
      const levels = ambienceMix(pose, interior, canteen)
      if (speaking) {
        levels.canteen *= .2
        levels.avenue *= .35
      }
      setAmbientZone(levels)
      if (levels.lawn > .3 && context.currentTime > nextChirp) {
        chirp(levels.lawn)
        nextChirp = context.currentTime + 2 + Math.random() * 4
      }
      if (previous) {
        const motion = Math.hypot(pose.x - previous.x, pose.z - previous.z)
        if (!pose.grounded || riding || motion > 3.5) stride = 0
        else if (motion > .001) {
          if (Math.abs(pose.y - previous.y) > .1) surface = 'step'
          stride += motion
          // Footsteps follow distance travelled, about one per 0.78 m.
          if (stride >= .78) {
            playStep(surface ?? sampleSurface(pose, previous.y, interior, paths))
            stride %= .78
            surface = null
          }
        }
      }
      previous = pose
    },
    silence,
    dispose() {
      enabled = false
      silence()
      sources?.forEach(source => source.stop())
      context?.close().catch(() => {})
    },
  }
}
