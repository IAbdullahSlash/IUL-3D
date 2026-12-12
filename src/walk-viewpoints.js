import { angleDelta } from './walk-motion.js'

const viewFields = ['x', 'y', 'z', 'heading', 'pitch', 'zoom']
const viewpointKey = 'campus-atlas:walk-viewpoints'
export const viewpointLimit = 40
/**
 * The worlds a view can be in. A view without `world` (every link and saved spot
 * made before interiors had their own world) is on the campus. The height `y`
 * already says which floor of a world the view is on.
 */
export const walkWorlds = ['campus', 'block-b']
const viewWorld = view => view.world ?? 'campus'

export function validWalkView(view) {
  return !!view && viewFields.every(key => Number.isFinite(view[key])) &&
    Math.abs(view.x) <= 1200 && Math.abs(view.z) <= 1200 && view.y >= -.191 && view.y <= 45 &&
    Math.abs(view.pitch) <= 1.48 && view.zoom >= 0 && view.zoom <= 7.2 && walkWorlds.includes(viewWorld(view))
}

/** Six numbers for a campus view; an interior view adds its world as a seventh field. */
export function encodeWalkView(view) {
  if (!validWalkView(view)) return ''
  const numbers = viewFields.map(key => String(view[key]))
  return [...numbers, ...(viewWorld(view) === 'campus' ? [] : [view.world])].join(',')
}

export function decodeWalkView(value) {
  if (typeof value !== 'string' || value.length > 180) return null
  const fields = value.split(',')
  const world = fields.length === viewFields.length + 1 ? fields.pop() : 'campus'
  if (fields.length !== viewFields.length || fields.some(field => !/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(field))) return null
  const view = Object.fromEntries(viewFields.map((key, i) => [key, Number(fields[i])]))
  if (world !== 'campus') view.world = world
  return validWalkView(view) ? view : null
}

export function getViewpoints(storage) {
  try {
    const data = JSON.parse(storage.getItem(viewpointKey) ?? '[]')
    if (!Array.isArray(data)) return []
    return data.slice(0, viewpointLimit).filter(record => typeof record?.name === 'string' &&
      record.name.trim() && record.name.length <= 60 && validWalkView(record.view))
  } catch {
    return []
  }
}

export function saveViewpoints(storage, records) {
  try {
    storage.setItem(viewpointKey, JSON.stringify(records.slice(0, viewpointLimit)))
    return true
  } catch {
    return false
  }
}

const maxSamples = 16384
const gap = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
const recordPoint = ({ x, y, z, heading }) => ({ x, y, z, heading })

export function createWalkRecording() {
  let samples = null, latest = null
  function appendPoint(pose, spacing) {
    if (!samples || !pose) return
    const distance = gap(samples.at(-1), pose)
    if (distance >= spacing && distance <= 4) samples.push(recordPoint(pose))
  }
  function stop(pose) {
    if (!samples) return false
    if (samples.length < maxSamples) appendPoint(pose, .005)
    let distance = 0
    const frames = samples.map((point, i) => {
      if (i) distance += gap(samples[i - 1], point)
      return { ...point, distance }
    })
    samples = null
    if (distance < 2) return false
    latest = { frames, distance }
    return true
  }
  return {
    get active() { return !!samples },
    get latest() { return latest },
    start(pose) { samples = [recordPoint(pose)] },
    append(pose) {
      appendPoint(pose, .15)
      if (samples?.length >= maxSamples) stop()
    },
    stop,
  }
}

export function replayPoint(recording, distance) {
  const frames = recording.frames
  if (distance <= 0) return frames[0]
  if (distance >= recording.distance) return frames.at(-1)
  let lo = 0, hi = frames.length - 1
  while (hi - lo > 1) {
    const midpoint = (hi + lo) >> 1
    if (frames[midpoint].distance < distance) lo = midpoint
    else hi = midpoint
  }
  const a = frames[lo], b = frames[hi], fraction = (distance - a.distance) / (b.distance - a.distance)
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction,
    z: a.z + (b.z - a.z) * fraction, heading: a.heading + angleDelta(b.heading, a.heading) * fraction }
}

export function replayBearing(recording, distance, fallback) {
  // A centered tangent stays forward-facing even as the camera nears the end.
  const before = replayPoint(recording, distance - .9)
  const after = replayPoint(recording, distance + .9)
  const dx = after.x - before.x, dz = after.z - before.z
  return Math.hypot(dx, dz) >= .08 ? Math.atan2(dx, -dz) : fallback
}
