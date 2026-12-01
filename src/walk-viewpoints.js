const viewFields = ['x', 'y', 'z', 'heading', 'pitch', 'zoom']
const viewpointKey = 'campus-atlas:walk-viewpoints'
export const viewpointLimit = 40

export function validWalkView(view) {
  return !!view && viewFields.every(key => Number.isFinite(view[key])) &&
    Math.abs(view.x) <= 1200 && Math.abs(view.z) <= 1200 && view.y >= -.191 && view.y <= 45 &&
    Math.abs(view.pitch) <= 1.48 && view.zoom >= 0 && view.zoom <= 7.2
}

export function encodeWalkView(view) {
  return validWalkView(view) ? viewFields.map(key => String(view[key])).join(',') : ''
}

export function decodeWalkView(value) {
  if (typeof value !== 'string' || value.length > 180) return null
  const fields = value.split(',')
  if (fields.length !== viewFields.length || fields.some(field => !/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(field))) return null
  const view = Object.fromEntries(viewFields.map((key, i) => [key, Number(fields[i])]))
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

const maxSamples = 8192
const gap = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)

export function createWalkRecording() {
  let samples = null, latest = null
  return {
    get active() { return !!samples },
    get latest() { return latest },
    start(pose) { samples = [{ x: pose.x, y: pose.y, z: pose.z, heading: pose.heading }] },
    append(pose) {
      if (!samples) return
      const distance = gap(samples.at(-1), pose)
      if (distance < .34 || distance > 4) return
      samples.push({ x: pose.x, y: pose.y, z: pose.z, heading: pose.heading })
      if (samples.length >= maxSamples) this.stop()
    },
    stop() {
      if (!samples) return false
      let distance = 0
      const frames = samples.map((point, i) => {
        if (i) distance += gap(samples[i - 1], point)
        return { ...point, distance }
      })
      samples = null
      if (distance < 2) return false
      latest = { frames, distance }
      return true
    },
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
    z: a.z + (b.z - a.z) * fraction, heading: a.heading }
}
