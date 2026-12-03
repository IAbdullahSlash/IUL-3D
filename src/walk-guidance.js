import { projectOntoSegment } from './places.js'
import { ARRIVAL_RADIUS } from './walk-navigation.js'

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

export function buildGuidance(points) {
  const segments = []
  const turns = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = distance(a, b)
    if (length < 0.04) continue
    const heading = Math.atan2(b[0] - a[0], a[1] - b[1])
    const previous = segments.at(-1)
    if (previous) {
      const difference = heading - previous.heading
      const angle = Math.atan2(Math.sin(difference), Math.cos(difference))
      if (Math.abs(angle) >= Math.PI / 7) {
        const label = Math.abs(angle) > 2.55 ? 'Turn around' : angle > 0 ? 'Turn right' : 'Turn left'
        turns.push({ point: a, heading, station: total, label })
      }
    }
    segments.push({ a, b, length, heading, start: total })
    total += length
  }
  return { segments, turns, total, finish: points.at(-1) }
}

export function locateOnRoute(route, point, progress = 0) {
  let nearest = { gap: Infinity, station: progress }
  for (const { a, b, length, start } of route.segments) {
    // Nearby parallel paths and crossings should not jump to a later leg.
    if (start + length < progress - 16 || start > progress + 28) continue
    const result = projectOntoSegment(point, a, b)
    const gap = distance(point, result.point), station = start + result.t * length
    if (gap < nearest.gap) nearest = { gap, station }
  }
  if (!route.segments.length) nearest.gap = distance(point, route.finish)
  return nearest
}

export function guidanceCue(route, location, point) {
  const remaining = Math.max(0, route.total - location.station)
  const arrived = remaining <= ARRIVAL_RADIUS && distance(point, route.finish) <= ARRIVAL_RADIUS
  const turn = route.turns.find(turn => turn.station > location.station + 0.65)
  return { remaining, arrived, turn }
}

export function turnInstruction(turn, station, places) {
  let landmark, nearest = 23
  for (const place of places) {
    if (place.kind === 'spot' || place.kind === 'ground' || place.kind === 'garden' || place.kind === 'parking') continue
    const separation = distance(turn.point, place.entrance)
    if (separation >= nearest) continue
    nearest = separation
    landmark = place.shortName
  }
  const meters = Math.max(0, Math.round(turn.station - station))
  if (landmark) return `${turn.label} at ${landmark}${meters > 4 ? ` · ${meters} m` : ''}`
  return meters > 4 ? `${turn.label} in ${meters} m` : turn.label
}

/** The fraction of a route segment already walked. */
export function walkedFraction(station, start, length) {
  return Math.min(1, Math.max(0, (station - start) / length))
}
