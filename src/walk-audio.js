import { projectOntoSegment } from './places.js'

export function walkSurface(pose, formerHeight, interior, paths) {
  if (Math.abs(pose.y - formerHeight) > .1) return 'step'
  if (interior === 'auditorium') return 'soft'
  if (interior || paths.some(path => path.points.slice(1).some((b, index) => {
    const { point } = projectOntoSegment([pose.x, pose.z], path.points[index], b)
    return Math.hypot(pose.x - point[0], pose.z - point[1]) <= (path.segmentWidths?.[index] ?? path.width) / 2 + .45
  }))) return 'paving'
  return 'soft'
}

export function walkCrowdLevel(pose, canteen) {
  const dx = pose.x - canteen.x, dz = pose.z - canteen.z
  const c = Math.cos(canteen.rotation), s = Math.sin(canteen.rotation)
  const x = Math.max(0, Math.abs(c * dx - s * dz) - canteen.w / 2)
  const z = Math.max(0, Math.abs(s * dx + c * dz) - canteen.d / 2)
  const amount = Math.max(0, 1 - Math.hypot(x, z) / 38)
  return amount * amount
}

const footsteps = {
  paving: { tone: 980, tail: .105, level: .23 },
  soft: { tone: 360, tail: .16, level: .19 },
  step: { tone: 580, tail: .12, level: .31 },
}

export function createWalkAudio(paths, canteen) {
  let context, master, crowd, noise, sources
  const activeSteps = new Set()
  let enabled = false, playing = false, request = 0
  let previous, stride = 0, surface = 'paving', lastStep = -Infinity, crowdLevel = -1

  function init(Audio) {
    context = new Audio()
    master = context.createGain()
    master.gain.value = 0
    master.connect(context.destination)
    const length = Math.floor(context.sampleRate * 3)
    noise = context.createBuffer(1, length, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * Math.min(1, i / 500, (length - 1 - i) / 500)

    const air = context.createBufferSource()
    const airFilter = context.createBiquadFilter()
    const airGain = context.createGain()
    air.buffer = noise
    air.loop = true
    airFilter.type = 'lowpass'
    airFilter.frequency.value = 460
    airGain.gain.value = .085
    air.connect(airFilter).connect(airGain).connect(master)
    air.start()

    const voices = context.createBufferSource()
    const band = context.createBiquadFilter()
    const rhythm = context.createOscillator()
    const variation = context.createGain()
    const texture = context.createGain()
    crowd = context.createGain()
    crowd.gain.value = 0
    voices.buffer = noise
    voices.loop = true
    band.type = 'bandpass'
    band.frequency.value = 440
    band.Q.value = .72
    rhythm.frequency.value = .83
    texture.gain.value = .66
    variation.gain.value = .28
    rhythm.connect(variation).connect(texture.gain)
    voices.connect(band).connect(texture).connect(crowd).connect(master)
    voices.start(0, 1.1)
    rhythm.start()
    sources = [air, voices, rhythm]
  }

  function playStep(kind) {
    const now = context.currentTime
    if (now - lastStep < .15) return
    lastStep = now
    const profile = footsteps[kind]
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const envelope = context.createGain()
    source.buffer = noise
    filter.type = 'lowpass'
    filter.frequency.value = profile.tone * (.91 + Math.random() * .18)
    envelope.gain.setValueAtTime(.0001, now)
    envelope.gain.exponentialRampToValueAtTime(profile.level, now + .014)
    envelope.gain.exponentialRampToValueAtTime(.0001, now + profile.tail)
    source.connect(filter).connect(envelope).connect(master)
    activeSteps.add(source)
    source.onended = () => {
      activeSteps.delete(source)
      source.disconnect()
      filter.disconnect()
      envelope.disconnect()
    }
    source.start(now, Math.random() * 2.5, profile.tail + .015)
  }

  function silence() {
    previous = undefined
    stride = 0
    surface = 'paving'
    if (!playing || !context) return
    playing = false
    master.gain.setTargetAtTime(0, context.currentTime, .04)
    for (const step of activeSteps) step.stop()
    activeSteps.clear()
  }

  return {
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
    update(pose, interior, riding) {
      if (!enabled || context?.state !== 'running') return
      if (!playing) {
        playing = true
        master.gain.setTargetAtTime(.32, context.currentTime, .18)
      }
      const level = walkCrowdLevel(pose, canteen)
      if (Math.abs(level - crowdLevel) > .008) {
        crowdLevel = level
        crowd.gain.setTargetAtTime(.28 * level, context.currentTime, .4)
      }
      if (previous) {
        const motion = Math.hypot(pose.x - previous.x, pose.z - previous.z)
        if (!pose.grounded || riding || motion > 3.5) stride = 0
        else if (motion > .001) {
          surface = Math.abs(pose.y - previous.y) > .1 ? 'step' : surface
          stride += motion
          if (stride >= .78) {
            playStep(surface === 'step' ? surface : walkSurface(pose, previous.y, interior, paths))
            stride %= .78
            surface = 'paving'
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
