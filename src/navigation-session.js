import { projectOntoSegment } from './routing/geometry.js'
import { ARRIVAL_RADIUS } from './walk-navigation.js'

// Walk-mode navigation: follows the walker along one route, keeps a steady match
// of where they are on it, says what to do next, notices when they leave it and
// replans without dropping the route until a new one succeeds. Pure logic: the
// caller supplies poses, the time, reachability and a planner, and renders the
// view this returns.
//
// States: navigating → off-route → (replanned) navigating; arrived; suspended
// (indoors, where campus routes do not apply); cancelled.

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
const headingOf = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1])

/** Metres over which a bend is measured on each side of a vertex. */
const BEND_WINDOW = 8
/** Vertices this close share one maneuver. */
const CLUSTER = 6
/** Smallest turn worth a cue: at a junction, and on a plain bend. */
const JUNCTION_TURN = Math.PI / 9, BEND_TURN = Math.PI / 5
/** Distances (m) before a maneuver at which the cue changes. */
export const PREPARE_AT = 30, NOW_AT = 9
/** Past the corner by this much, a maneuver is done. */
const DONE_AFTER = 2.5
/** Fastest plausible travel (cycling), m/s, for matching. */
const MAX_SPEED = 7

function labelFor(angle) {
  const a = Math.abs(angle)
  if (a > 2.55) return 'Turn around'
  const side = angle > 0 ? 'right' : 'left'
  return a < Math.PI / 3.6 ? `Bear ${side}` : `Turn ${side}`
}

/** Point and heading `d` metres along the polyline (clamped). */
function along(segments, total, d) {
  const s = Math.max(0, Math.min(total, d))
  for (const seg of segments) if (s <= seg.start + seg.length || seg === segments.at(-1)) {
    const t = seg.length ? (s - seg.start) / seg.length : 0
    return { point: [seg.a[0] + (seg.b[0] - seg.a[0]) * t, seg.a[1] + (seg.b[1] - seg.a[1]) * t], heading: seg.heading }
  }
  return { point: segments[0]?.a ?? [0, 0], heading: 0 }
}

/**
 * Geometry and maneuvers for a route ({ points, legs? }). `isJunction(point)` says
 * whether a vertex is a path junction, where smaller turns still need a cue.
 * Collinear vertices are merged, so cutting a straight run into pieces changes
 * nothing.
 */
export function buildNavigation(route, { isJunction = () => false } = {}) {
  const raw = route.points
  // Merge collinear and tiny segments.
  const points = []
  for (const p of raw) {
    if (points.length && distance(points.at(-1), p) < 0.04) continue
    if (points.length >= 2) {
      const a = points.at(-2), b = points.at(-1)
      if (Math.abs(wrap(headingOf(b, p) - headingOf(a, b))) < 0.035 && !isJunction(b)) points.pop()
    }
    points.push(p)
  }
  const segments = []
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = distance(a, b)
    segments.push({ a, b, length, heading: headingOf(a, b), start: total, index: i - 1 })
    total += length
  }
  // Path names by station, from the route's legs when it has them.
  const names = []
  if (route.legs) {
    let s = 0
    for (const leg of route.legs) { names.push({ start: s, end: s + leg.distance, name: leg.name }); s += leg.distance }
  }
  // The named path at a station. An unnamed stretch (the short walk onto a path)
  // takes the name of the path it leads to.
  const nameAt = station => {
    const i = names.findIndex(n => station >= n.start - 1e-6 && station < n.end)
    const from = i < 0 ? Math.max(0, names.length - 1) : i
    for (let j = from; j < names.length; j++) if (names[j]?.name) return names[j].name
    return null
  }
  // Turn at each vertex: the heading change over a short window either side, so a
  // jagged vertex reads as the bend it belongs to.
  const candidates = []
  for (let i = 1; i < segments.length; i++) {
    const station = segments[i].start, at = segments[i].a
    const before = along(segments, total, station - BEND_WINDOW / 2).point
    const after = along(segments, total, station + BEND_WINDOW / 2).point
    const raw = wrap(segments[i].heading - segments[i - 1].heading)
    const windowed = wrap(headingOf(at, after) - headingOf(before, at))
    // Short segments either side: the window sees the whole bend, so use it.
    const angle = Math.abs(windowed) > Math.abs(raw) ? windowed : raw
    candidates.push({ station, point: at, angle: raw, strength: angle, junction: isJunction(at), heading: segments[i].heading })
  }
  // Vertices closer than CLUSTER form one bend: its turn is the sum of their turns,
  // so a gradual curve of small steps reads as one turn, and a zigzag cancels out.
  const clusters = []
  for (const c of candidates) {
    const last = clusters.at(-1)
    if (last && c.station - last.members.at(-1).station < CLUSTER) last.members.push(c)
    else clusters.push({ members: [c] })
  }
  const maneuvers = clusters.map(({ members }) => {
    const angle = members.length === 1 ? members[0].strength : members.reduce((sum, m) => sum + m.angle, 0)
    // Place the cue where half the bend has been turned.
    let run = 0, pick = members[0]
    for (const m of members) { run += m.angle; pick = m; if (Math.abs(run) >= Math.abs(angle) / 2) break }
    return { station: pick.station, point: pick.point, heading: members.at(-1).heading, angle, junction: members.some(m => m.junction) }
  })
  const kept = maneuvers.filter(m => Math.abs(m.angle) >= (m.junction ? JUNCTION_TURN : BEND_TURN))
  for (const m of kept) {
    m.label = labelFor(m.angle)
    m.onto = nameAt(m.station + 0.5)
    m.from = nameAt(Math.max(0, m.station - 0.5))
  }
  return { segments, maneuvers: kept, total, finish: points.at(-1), nameAt, start: points[0] }
}

/** Where `point` lies on the route, near the last match unless `global`. */
export function matchOnRoute(nav, point, last, { dt = 0.125, global = false } = {}) {
  const reach = global ? Infinity : MAX_SPEED * Math.max(dt, 0.05) + 6
  let best = null
  for (const seg of nav.segments) {
    const { point: on, t } = projectOntoSegment(point, seg.a, seg.b)
    const station = seg.start + t * seg.length, gap = distance(point, on)
    // Score the projected station itself: far from the last match costs extra.
    const jump = last === null ? 0 : Math.max(0, Math.abs(station - last) - reach)
    const score = gap + jump * 2
    if (!best || score < best.score) best = { score, gap, station, segment: seg, on }
  }
  if (!best) return { gap: distance(point, nav.finish), station: 0, on: nav.finish }
  return best
}

/** A cue's wording for a maneuver `ahead` metres away. */
export function maneuverText(m, ahead, phase) {
  const target = m.onto && m.onto !== m.from ? (m.onto.endsWith(' approach') ? ` towards ${m.onto.slice(0, -9)}` : ` onto ${m.onto}`) : ''
  if (m.label === 'Turn around') return phase === 'now' ? 'Turn around' : `Turn around in ${Math.round(ahead)} m`
  if (phase === 'now') return `${m.label}${target}`
  return `In ${Math.round(ahead)} m, ${m.label.toLowerCase()}${target}`
}

/**
 * A navigation session for `route` to `destination` ({ placeId, name }).
 * options: { isJunction, corridor (half-width tolerance, m), canArrive(point, finish) }
 */
export function createNavigationSession(route, destination, options = {}) {
  let nav = buildNavigation(route, options)
  let current = route
  let state = 'navigating', station = null, lastTime = null, maneuverIndex = 0
  let offSince = null, retryAt = 0, failures = 0, lastAnnouncement = null, version = 1
  const corridor = options.corridor ?? 4.5
  const leaveAt = corridor + 1.5

  function install(next) {
    current = next
    nav = buildNavigation(next, options)
    station = null
    maneuverIndex = 0
    offSince = null
    version++
  }

  /**
   * Advances the session to `pose` at `time` (ms). `plan()` returns a fresh route
   * from the walker's position ({ ok, points, ... }) when asked to replan.
   */
  function update(pose, time, { plan, indoors = false } = {}) {
    if (state === 'cancelled' || state === 'arrived') return view(pose)
    if (indoors) { state = 'suspended'; return view(pose) }
    if (state === 'suspended') state = 'navigating'
    const point = [pose.x, pose.z]
    const dt = lastTime === null ? 0.125 : Math.min(2, (time - lastTime) / 1000)
    lastTime = time
    let match = matchOnRoute(nav, point, station, { dt, global: station === null || state === 'off-route' })
    if (match.gap <= corridor || (state === 'navigating' && match.gap <= leaveAt)) station = match.station
    // Leaving the route: beyond the corridor for most of a second.
    if (match.gap > leaveAt) {
      offSince ??= time
      if (time - offSince > 900) state = 'off-route'
    } else if (match.gap <= corridor) {
      offSince = null
      if (state === 'off-route') state = 'navigating'
    }
    if (state === 'off-route' && plan && time >= retryAt) {
      const next = plan()
      if (next?.ok !== false && next?.points?.length > 1) {
        install(next)
        failures = 0
        retryAt = time + 3000
        state = 'navigating'
        match = matchOnRoute(nav, point, null, { global: true })
        station = match.station
        return view(pose, { rerouted: true, match })
      }
      failures++
      retryAt = time + Math.min(8000, 1800 * 2 ** (failures - 1))
    }
    // Maneuvers stay until the walker is past the corner on the outgoing leg.
    while (maneuverIndex < nav.maneuvers.length && (station ?? 0) >= nav.maneuvers[maneuverIndex].station + DONE_AFTER) maneuverIndex++
    const remaining = Math.max(0, nav.total - (station ?? 0))
    if (remaining <= ARRIVAL_RADIUS && distance(point, nav.finish) <= ARRIVAL_RADIUS && (options.canArrive?.(point, nav.finish) ?? true)) state = 'arrived'
    return view(pose, { match })
  }

  function view(pose, { rerouted = false, match = null } = {}) {
    const s = station ?? 0
    const remaining = Math.max(0, nav.total - s)
    const next = nav.maneuvers[maneuverIndex] ?? null
    const ahead = next ? Math.max(0, next.station - s) : null
    const phase = state !== 'navigating' || !next ? null : ahead <= NOW_AT ? 'now' : ahead <= PREPARE_AT ? 'prepare' : 'continue'
    const name = destination?.name ?? 'your destination'
    let instruction
    if (state === 'arrived') instruction = `You’ve reached ${name}`
    else if (state === 'suspended') instruction = 'Directions paused indoors'
    else if (state === 'off-route') instruction = 'Return to the route'
    else if (!next) instruction = `Continue to ${name}`
    else if (phase === 'continue') {
      const road = nav.nameAt(s)
      instruction = road ? `Continue along ${road} · ${Math.round(ahead)} m` : `Continue for ${Math.round(ahead)} m`
    } else instruction = maneuverText(next, ahead, phase)
    // Announce changes of what to do, not every distance tick.
    const key = state === 'navigating' ? `${maneuverIndex}:${phase}` : state
    let announce = null
    if (rerouted) announce = 'Route updated from your position.'
    else if (key !== lastAnnouncement && (phase === 'prepare' || phase === 'now' || state === 'arrived' || state === 'off-route')) announce = instruction
    if (!rerouted) lastAnnouncement = key
    return {
      state, instruction, remaining, phase, announce, rerouted, version,
      progress: s, route: current, gap: match?.gap ?? null,
      maneuver: next && phase && phase !== 'continue' ? next : null,
      ahead,
      onRoute: state === 'navigating' && (match?.gap ?? 0) <= corridor,
    }
  }

  return {
    update,
    get state() { return state },
    get route() { return current },
    get navigation() { return nav },
    get progress() { return station ?? 0 },
    /** Replaces the route now (a caller-driven replan). */
    replace(next) { install(next); state = 'navigating' },
    cancel() { state = 'cancelled' },
  }
}
