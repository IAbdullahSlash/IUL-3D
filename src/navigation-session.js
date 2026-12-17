import { projectOntoSegment } from './routing/geometry.js'
import { ARRIVAL_RADIUS } from './walk-navigation.js'

// Walk-mode navigation: follows the walker along one route, keeps a steady match
// of where they are on it, says what to do next, notices when they leave it and
// replans without dropping the route until a new one succeeds. Pure logic: the
// caller supplies poses, the time, reachability and a planner, and renders the
// view this returns.
//
// States: navigating → off-route → (replanned) navigating, or failed after repeated
// failed replans (still retrying slowly); arrived; suspended (indoors, where campus
// routes do not apply); cancelled. A planner may answer at once or with a promise:
// one replan runs at a time, and an answer for a route that has since been replaced
// or cancelled is discarded.

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
const headingOf = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1])

/** Metres over which a bend is measured on each side of a vertex. */
const BEND_WINDOW = 8
/** Vertices this close share one maneuver. */
const CLUSTER = 6
/** Smallest turn worth a cue: at a junction, and on a plain bend. */
const JUNCTION_TURN = Math.PI / 9, BEND_TURN = Math.PI / 5
/** A turn this sharp at one vertex is never merged with its neighbours. */
const SHARP = Math.PI * 2 / 9
/** A second turn within this many metres is announced with the first. */
const THEN_WITHIN = 14
/** Distances (m) before a maneuver at which the cue changes. */
export const PREPARE_AT = 30, NOW_AT = 9
/** Past the corner by this much, a maneuver is done. */
const DONE_AFTER = 2.5
/** Consecutive failed replans before the session reports it has failed. */
const FAIL_AFTER = 5
/** Fastest plausible travel (cycling), m/s, for matching. */
const MAX_SPEED = 7
// Gap difference (m) between a hairpin's legs below which a walker found again
// beside it could be on either leg.
const UNSURE_MARGIN = 1.5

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
  // Hairpins: adjacent legs that double back (over ~143°). Their legs can run a
  // metre apart, so matching passes the tip through a gate (see matchOnRoute).
  // `axis` points away from the tip, along both legs; `q` below measures along it.
  const reversals = []
  for (let i = 1; i < segments.length; i++) {
    const A = segments[i - 1], B = segments[i]
    if (!A.length || !B.length) continue
    const ua = [(A.b[0] - A.a[0]) / A.length, (A.b[1] - A.a[1]) / A.length]
    const ub = [(B.b[0] - B.a[0]) / B.length, (B.b[1] - B.a[1]) / B.length]
    if (ua[0] * ub[0] + ua[1] * ub[1] >= -.8) continue
    const ax = ub[0] - ua[0], az = ub[1] - ua[1], n = Math.hypot(ax, az)
    reversals.push({ A, B, tip: B.a, axis: [ax / n, az / n] })
  }
  // Path names by station, from the route's legs when it has them.
  const names = []
  if (route.legs) {
    let s = 0
    // Routing-only connectors (to a side door) are not paths to name in a cue.
    for (const leg of route.legs) { names.push({ start: s, end: s + leg.distance, name: leg.kind === 'connector' ? null : leg.name, width: leg.width }); s += leg.distance }
  }
  // The named path at a station. An unnamed stretch (the short walk onto a path)
  // takes the name of the path it leads to.
  const nameAt = station => {
    const i = names.findIndex(n => station >= n.start - 1e-6 && station < n.end)
    const from = i < 0 ? Math.max(0, names.length - 1) : i
    for (let j = from; j < names.length; j++) if (names[j]?.name) return names[j].name
    return null
  }
  /** How far from the line still counts as on the route here: half the path's width plus room. */
  const corridorAt = station => {
    const width = names.find(n => station >= n.start - 1e-6 && station < n.end)?.width
    return Math.min(7.5, Math.max(4, (width ?? 3) / 2 + 3))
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
  // A sharp turn is always its own maneuver, so two close junction turns (a dogleg)
  // stay two cues. Gentle steps in the same direction closer than CLUSTER form one
  // bend whose turn is their sum, so a gradual curve reads as one turn.
  const clusters = []
  for (const c of candidates) {
    const sharp = Math.abs(c.angle) >= SHARP
    const last = clusters.at(-1)
    const joins = last && !sharp && !last.sharp && c.station - last.members.at(-1).station < CLUSTER &&
      Math.sign(c.angle) === Math.sign(last.members.reduce((sum, m) => sum + m.angle, 0) || c.angle)
    if (joins) last.members.push(c)
    else clusters.push({ members: [c], sharp })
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
  kept.forEach((m, i) => { const next = kept[i + 1]; if (next && next.station - m.station <= THEN_WITHIN) m.then = next })
  return { segments, maneuvers: kept, total, finish: points.at(-1), nameAt, corridorAt, start: points[0], reversals }
}

/**
 * Where `point` lies on the route. Near the last match (within a plausible-speed
 * window) unless `global`; `jump` is how far beyond that window the best match lies
 * (0 when it is within reach). `motion` ([dx, dz] since the last update) favours
 * segments running the way the walker is moving, where paths cross.
 *
 * At a hairpin (nav.reversals) the two legs can lie closer than a walker's drift,
 * so position alone cannot tell them apart. With `leg` (the segment last matched)
 * the match stays on that leg until the walker reaches the tip, holds at the tip
 * while they turn, and moves to the other leg once they leave the tip along it.
 * `armed` is the hairpin being turned, returned as `match.armed`. This works the
 * same walking forwards or back; an ordinary corner never enters it.
 */
export function matchOnRoute(nav, point, last, { dt = 0.125, global = false, motion = null, leg = null, armed = null, corridor = nav.corridorAt } = {}) {
  const reach = global ? Infinity : MAX_SPEED * Math.max(dt, 0.05) + 6
  const moving = motion && Math.hypot(...motion) > 0.3 ? Math.hypot(...motion) : 0
  let best = null, pair = null, preferred = null, suppress = null
  if (!global && leg && last !== null) {
    // A leg can belong to two hairpins (one at each end): the one being turned,
    // else the one whose tip is nearer.
    const pairs = nav.reversals?.filter(r => r.A === leg || r.B === leg) ?? []
    pair = pairs.includes(armed) ? armed
      : pairs.sort((a, b) => distance(point, a.tip) - distance(point, b.tip))[0] ?? null
  }
  if (pair) {
    const other = leg === pair.A ? pair.B : pair.A
    const q = (point[0] - pair.tip[0]) * pair.axis[0] + (point[1] - pair.tip[1]) * pair.axis[1]
    const project = seg => {
      const { point: on, t } = projectOntoSegment(point, seg.a, seg.b)
      return { gap: distance(point, on), station: seg.start + t * seg.length, segment: seg, on, jump: 0 }
    }
    const entering = q <= .55 && distance(point, pair.tip) <= 2 && Math.abs(last - pair.B.start) <= reach
    // The legs swap only through the gate: whichever this step rules out stays
    // out even when the preferred match is too far to take.
    if (armed === pair || entering) {
      if (q >= 1.05) {
        preferred = { ...project(other), armed: null }
        suppress = leg
      } else {
        preferred = { gap: distance(point, pair.tip), station: pair.B.start, segment: leg, on: pair.tip, jump: 0, armed: pair }
        suppress = other
      }
    } else {
      preferred = project(leg)
      suppress = other
    }
    if (Math.abs(preferred.station - last) > reach || preferred.gap > corridor(preferred.station)) preferred = null
    if (preferred) best = { ...preferred, score: preferred.gap }
  }
  for (const seg of nav.segments) {
    if (preferred ? seg === pair.A || seg === pair.B : seg === suppress) continue
    const { point: on, t } = projectOntoSegment(point, seg.a, seg.b)
    const station = seg.start + t * seg.length, gap = distance(point, on)
    const jump = last === null ? 0 : Math.max(0, Math.abs(station - last) - reach)
    let score = gap + jump * 2
    if (moving) {
      // Along or against the segment both count as moving with it.
      const along = Math.abs((motion[0] * (seg.b[0] - seg.a[0]) + motion[1] * (seg.b[1] - seg.a[1])) / (moving * (seg.length || 1)))
      score += 1.5 * (1 - along)
    }
    if (!best || score < best.score) best = { score, gap, station, segment: seg, on, jump }
  }
  if (!best) return { gap: distance(point, nav.finish), station: 0, on: nav.finish, jump: 0 }
  return best
}

/**
 * Written directions for a route's navigation: a stretch along each path between
 * turns, each turn with the path it leads onto, then arrival. Unlike merging legs
 * by path name, this keeps every turn the walker has to make.
 */
export function itinerary(nav, destinationName, entranceLabel = null) {
  const steps = []
  const stops = [0, ...nav.maneuvers.map(m => m.station), nav.total]
  for (let i = 1; i < stops.length; i++) {
    const length = stops[i] - stops[i - 1]
    if (length >= 0.5) {
      const road = nav.nameAt(stops[i - 1] + Math.min(0.5, length / 2))
      // A few unnamed metres to the door are part of arriving.
      if (road || length >= 4) steps.push(road ? `Follow ${road} for ${Math.round(length)} m.` : `Walk ${Math.round(length)} m.`)
    }
    const m = i <= nav.maneuvers.length ? nav.maneuvers[i - 1] : null
    if (m) steps.push(`${maneuverText({ ...m, then: null }, 0, 'now')}.`)
  }
  const by = entranceLabel ? ` by the ${entranceLabel.toLowerCase()}` : ''
  steps.push(`Arrive at ${destinationName}${by}.`)
  return steps
}

/** A cue's wording for a maneuver `ahead` metres away. */
export function maneuverText(m, ahead, phase) {
  const target = m.onto && m.onto !== m.from ? (m.onto.endsWith(' approach') ? ` towards ${m.onto.slice(0, -9)}` : ` onto ${m.onto}`) : ''
  if (m.label === 'Turn around') return phase === 'now' ? 'Turn around' : `Turn around in ${Math.round(ahead)} m`
  // A dogleg: say both turns together.
  const then = m.then ? `, then ${m.then.label.toLowerCase()}` : ''
  if (phase === 'now') return `${m.label}${then ? then : target}`
  return `In ${Math.round(ahead)} m, ${m.label.toLowerCase()}${then ? then : target}`
}

/**
 * A navigation session for `route` to `destination` ({ placeId, name }).
 * options: { isJunction, corridor (half-width tolerance, m), canArrive(point, finish) }
 */
export function createNavigationSession(route, destination, options = {}) {
  let nav = buildNavigation(route, options)
  let current = route
  let state = 'navigating', station = null, lastTime = null, maneuverIndex = 0, lastPoint = null
  // The leg last matched and the hairpin being turned, if any: see matchOnRoute.
  // `unsure` is a hairpin the walker was found beside from off the route: the tip
  // belongs to both legs, so which one they are on is unknown until clear of it.
  let leg = null, armed = null, unsure = null
  let offSince = null, retryAt = 0, failures = 0, lastAnnouncement = null, version = 1
  // On the route within the corridor (from the path's width unless given); off it
  // beyond the corridor plus 1.5 m, so the decision does not flicker at the edge.
  const corridorAt = s => options.corridor ?? nav.corridorAt(s ?? 0)

  let pending = null, settled = null
  /** Installs a replanned route, or records a failure; returns the new match when installed. */
  function accept(next, time, point) {
    if (next?.ok !== false && next?.points?.length > 1) {
      install(next)
      failures = 0
      retryAt = time + 3000
      state = 'navigating'
      const match = matchOnRoute(nav, point, null, { global: true })
      station = match.station
      settleLeg(point, match, true)
      return match
    }
    failures++
    retryAt = time + Math.min(8000, 1800 * 2 ** (failures - 1))
    // After repeated failures, say so plainly; replanning keeps trying slowly.
    if (failures >= FAIL_AFTER) state = 'failed'
    return null
  }
  function install(next) {
    current = next
    nav = buildNavigation(next, options)
    station = null
    maneuverIndex = 0
    offSince = null
    lastPoint = null
    leg = armed = unsure = null
    version++
  }

  // Records the matched leg for the hairpin gate. A walker found again from off
  // the route (or on a new route) beside a hairpin, where its other leg is about
  // as close, could be on either: the gate waits until the legs tell them apart.
  function settleLeg(point, match, recovering) {
    const gapTo = seg => distance(point, projectOntoSegment(point, seg.a, seg.b).point)
    const pair = nav.reversals.find(r => r === unsure || r.A === match.segment || r.B === match.segment)
    if (recovering && pair) {
      const other = match.segment === pair.A ? pair.B : pair.A
      unsure = gapTo(other) - match.gap < UNSURE_MARGIN ? pair : null
    } else if (unsure && Math.abs(gapTo(unsure.A) - gapTo(unsure.B)) >= UNSURE_MARGIN) unsure = null
    leg = unsure ? null : match.segment ?? leg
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
    const motion = lastPoint ? [point[0] - lastPoint[0], point[1] - lastPoint[1]] : null
    lastPoint = point
    // Off the route, or after replanning failed, find the walker anywhere on it.
    const global = station === null || state === 'off-route' || state === 'failed'
    // Found again after losing the route (the first match of a session is not).
    const recovering = global && station !== null
    let match = matchOnRoute(nav, point, station, { dt, global, motion, leg, armed, corridor: corridorAt })
    // A match beyond plausible travel is not taken: it reads as leaving the route,
    // and the global match while off the route recovers it.
    const away = match.gap + match.jump
    const corridor = corridorAt(match.station), leaveAt = corridor + 1.5
    if (away <= corridor || (state === 'navigating' && away <= leaveAt)) {
      station = match.station
      const entered = leg
      settleLeg(point, match, recovering)
      // A match outside the gate (a brief drift beyond the tip hold) keeps the
      // turn armed while it stays on the leg it was entered from. Reaching the
      // other leg that way completes the turn.
      armed = global || !leg ? null : match.armed !== undefined ? match.armed
        : armed && leg === entered ? armed : null
    }
    // Leaving the route: beyond the corridor for most of a second.
    if (away > leaveAt) {
      offSince ??= time
      if (time - offSince > 900 && state === 'navigating') state = 'off-route'
    } else if (away <= corridor) {
      offSince = null
      if (state === 'off-route' || state === 'failed') { state = 'navigating'; failures = 0 }
    }
    // A replan that finished in the background: take it only if it belongs to the
    // route still in use (nothing replaced or cancelled it meanwhile).
    if (settled) {
      const { result, forVersion } = settled
      settled = null
      if (forVersion === version && (state === 'off-route' || state === 'failed')) {
        const done = accept(result, time, point)
        if (done) return view(pose, { rerouted: true, match: done })
      }
    }
    if ((state === 'off-route' || state === 'failed') && plan && !pending && time >= retryAt) {
      const next = plan()
      if (next && typeof next.then === 'function') {
        // One replan at a time; its answer is applied on a later update.
        const forVersion = version
        pending = next.then(
          result => { pending = null; settled = { result, forVersion } },
          () => { pending = null; settled = { result: null, forVersion } },
        )
      } else {
        const done = accept(next, time, point)
        if (done) return view(pose, { rerouted: true, match: done })
      }
    }
    // The next maneuver is the first the walker is not yet past (by DONE_AFTER on its
    // outgoing leg), so walking back past a corner brings its cue back.
    maneuverIndex = nav.maneuvers.findIndex(m => (station ?? 0) < m.station + DONE_AFTER)
    if (maneuverIndex < 0) maneuverIndex = nav.maneuvers.length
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
    else if (state === 'failed') instruction = 'No route from here. Return to the route or choose another destination.'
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
      onRoute: state === 'navigating' && (match?.gap ?? 0) + (match?.jump ?? 0) <= corridorAt(s),
    }
  }

  return {
    update,
    get state() { return state },
    get route() { return current },
    get navigation() { return nav },
    get progress() { return station ?? 0 },
    /** Replaces the route now (a caller-driven replan). */
    replace(next) { install(next); state = 'navigating'; failures = 0 },
    cancel() { state = 'cancelled'; version++ },
    /** Whether a background replan is running. */
    get replanning() { return !!pending },
  }
}
