import { dist, polylineLength, tidy } from './geometry.js'

// One query engine for every route request. A request names where it starts and
// ends: a place ({ placeId }) or a walkable point ({ point: [x, z], worldId }).
// Each end becomes a set of weighted links into the graph: a place through the
// entrances it allows for leaving or arriving, a point through the reachable path
// edges near it (a straight connector to the edge, then the partial edge to either
// end node). One shortest-path search from every start link to every end link
// returns the best whole journey.
//
// Results are { ok: true, worldId, points, distance, legs, steps, ... } with the
// distance unrounded, or { ok: false, code } where code is one of:
// unknown-place, unsupported-world, invalid-point, stair-entrance,
// outside-service-area, no-reachable-connector, no-step-free-path, no-route.

export const CAMPUS = 'campus'
/** How far a point may be from a path edge and still join it. */
export const MAX_JOIN = 72
/** Joins up to this much farther than the nearest reachable one may compete. */
export const JOIN_SLACK = 12
/** An off-path metre counts this many path metres when choosing between routes. */
export const OFF_PATH_WEIGHT = 1.5
/** A destination entrance this close and reachable is walked to directly. */
const DIRECT_HOP = 2.5
/** Waypoint distances tried to walk round an obstacle onto a path. */
const DETOUR_RADII = [3, 6, 10]
/**
 * The last resort out of a pocket (a lawn sunk below kerbs, a porch behind
 * planters): the ground is walked outward in steps of SEARCH_STEP metres, up to
 * SEARCH_RADIUS away and SEARCH_CELLS steps in all, until a path join within
 * SEARCH_JOIN metres is in straight reach. A start boxed in so tightly that
 * hardly any step fits (a nook between porch columns) is searched again in
 * half steps.
 */
const SEARCH_STEP = 1, SEARCH_RADIUS = 30, SEARCH_CELLS = 2400, SEARCH_JOIN = 6
const searchMoves = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
/** The off-path points a join is reached through, outward from its point: none, one detour waypoint, or a searched way out. */
const waypointsOf = join => join.waypoints ?? (join.waypoint ? [join.waypoint] : [])
function insideRing([x, z], ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j]
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside
  }
  return inside
}
let requests = 0

class Heap {
  constructor() { this.items = [] }
  get size() { return this.items.length }
  push(item) {
    const a = this.items
    a.push(item)
    let i = a.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (a[parent].score <= a[i].score) break;
      [a[parent], a[i]] = [a[i], a[parent]]
      i = parent
    }
  }
  pop() {
    const a = this.items, top = a[0], last = a.pop()
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < a.length && a[l].score < a[m].score) m = l
        if (r < a.length && a[r].score < a[m].score) m = r
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}

export function createRouter(graph, { places }) {
  const placeById = new Map(places.map(place => [place.id, place]))
  // Where walking off the paths is allowed: { inside(point), avoid: [[x, z], ...][] }.
  // Off-path connectors and detour waypoints must stay inside and cross no avoided
  // area. Without a policy, anywhere is allowed (the collision checks still apply).
  let policy = null
  // Doors out of interior worlds: { [worldId]: [{ id, label, exit: [x, z] }] }. A
  // route from inside such a world starts at its exits, on the campus side.
  let portals = {}
  const crosses = (a, b, ring) => ring.some((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const d = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
    return d(a, b, p) * d(a, b, q) < 0 && d(p, q, a) * d(p, q, b) < 0
  }) || insideRing(a, ring) || insideRing(b, ring)
  const offPathAllowed = (a, b) => !policy || ((policy.inside?.(a) ?? true) && (policy.inside?.(b) ?? true) && !(policy.avoid ?? []).some(ring => crosses(a, b, ring)))
  const fail = (code, detail) => ({ ok: false, code, ...(detail ? { detail } : {}) })

  /** Whether walking the stretch from → to along a path edge is allowed. */
  function partialAllowed(from, to, options) {
    // Only a genuinely zero-length stretch skips the checks.
    if (dist(from, to) < 1e-6) return true
    if (options.stairsFree) return !!options.stepFreeEdge?.(from, to)
    if (!options.canReach) return true
    // A short probe from the join toward the node checks the start of the stretch;
    // the rest is path geometry the graph vouches for.
    const sample = Math.min(1, 2 / dist(from, to))
    return options.canReach([from[0] + (to[0] - from[0]) * sample, from[1] + (to[1] - from[1]) * sample], from)
  }

  /**
   * The reachable edge joins near `point` that may compete: within `slack` of the
   * nearest reachable one. When no straight connector reaches any path, a short
   * detour through one open waypoint (up to DETOUR_RADII away) is tried instead.
   */
  function joinsFor(point, reach, reachVia, maxDistance, slack) {
    const near = graph.edgesNear(point, maxDistance)
    if (!near.length) return { joins: [], code: 'outside-service-area' }
    const pick = (candidates, check) => {
      const joins = []
      let limit = Infinity
      for (const join of candidates) {
        if (join.gap > limit) break
        if (!check(join)) continue
        if (limit === Infinity) limit = join.gap + slack
        joins.push(join)
      }
      return joins
    }
    const joins = pick(near, reach)
    if (joins.length || !reachVia) return { joins, code: joins.length ? null : 'no-reachable-connector' }
    // Round an obstacle: a waypoint the point reaches, then a straight connector from it.
    for (const radius of DETOUR_RADII) {
      const found = []
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, waypoint = [point[0] + Math.cos(a) * radius, point[1] + Math.sin(a) * radius]
        if (!reachVia.toWaypoint(waypoint)) continue
        for (const join of graph.edgesNear(waypoint, maxDistance).slice(0, 3)) {
          if (!reachVia.fromWaypoint(waypoint, join.on)) continue
          found.push({ ...join, gap: radius + join.gap, waypoint })
          break
        }
      }
      if (found.length) return { joins: found.sort((p, q) => p.gap - q.gap).slice(0, 4), code: null, detour: true }
    }
    let out = searchOut(point, reachVia, SEARCH_STEP)
    if (!out.join && out.explored < 30) out = searchOut(point, reachVia, SEARCH_STEP / 2)
    return out.join ? { joins: [out.join], code: null, detour: true } : { joins: [], code: 'no-reachable-connector' }
  }

  /**
   * Walks outward from `point` over a grid (breadth first, so the fewest steps
   * win) until a cell reaches a path join straight; the steps there are then
   * pulled taut into a few straight legs. Returns { join } with the join's
   * `waypoints` (outward from the point) and `gap` as the walked length, or
   * { explored } with how many cells were reached.
   */
  function searchOut(point, reachVia, size) {
    const key = (i, j) => i + ',' + j
    const start = { i: 0, j: 0, at: point, parent: null }
    const seen = new Set([key(0, 0)]), queue = [start]
    let goal = null
    for (let head = 0; head < queue.length && !goal && seen.size < SEARCH_CELLS; head++) {
      const cell = queue[head]
      for (const [di, dj] of searchMoves) {
        const i = cell.i + di, j = cell.j + dj, k = key(i, j)
        if (seen.has(k) || Math.hypot(i, j) * size > SEARCH_RADIUS) continue
        const at = [point[0] + i * size, point[1] + j * size]
        if (!reachVia.step(cell.at, at)) continue
        seen.add(k)
        const next = { i, j, at, parent: cell }
        queue.push(next)
        const join = graph.edgesNear(at, SEARCH_JOIN).slice(0, 3).find(candidate => reachVia.fromWaypoint(at, candidate.on))
        if (join) { goal = { cell: next, join }; break }
      }
    }
    if (!goal) return { explored: seen.size }
    const trail = []
    for (let cell = goal.cell; cell; cell = cell.parent) trail.unshift(cell.at)
    // Pull taut: from each kept point, jump to the farthest later step in straight reach.
    const waypoints = []
    for (let from = 0; from < trail.length - 1;) {
      let to = from + 1
      for (let far = Math.min(trail.length - 1, from + 16); far > from + 1; far--) {
        if (reachVia.step(trail[from], trail[far])) { to = far; break }
      }
      waypoints.push(trail[to])
      from = to
    }
    const walked = [point, ...waypoints].reduce((total, p, n, all) => total + (n ? dist(all[n - 1], p) : 0), 0)
    return { join: { ...goal.join, gap: walked + goal.join.gap, waypoints } }
  }

  // An end of the request as links into the graph: [{ node, score, distance, via }].
  function resolve(end, role, options, slack = JOIN_SLACK) {
    if (!end || typeof end !== 'object') return { error: fail('invalid-point') }
    // Every end belongs to a world; the campus graph serves only the campus. From
    // inside a world with doors, the route starts at each door's campus side.
    if ((end.worldId ?? CAMPUS) !== CAMPUS) {
      const exits = portals[end.worldId]
      if (role !== 'start' || !exits?.length) return { error: fail('unsupported-world') }
      const links = []
      for (const portal of exits) {
        // The door's apron is campus ground the graph vouches for: no walker probe.
        const outside = resolve({ point: portal.exit }, 'start', { ...options, canReach: undefined }, slack)
        if (outside.error) continue
        for (const link of outside.links) links.push({ ...link, via: { ...link.via, origin: portal.exit, portal: { world: end.worldId, ...portal } } })
      }
      return links.length ? { links, portal: true } : { error: fail('no-route') }
    }
    if (end.placeId) {
      const place = placeById.get(end.placeId)
      if (!place) return { error: fail('unknown-place') }
      let entrances = place.entrances.filter(e => (role === 'start' ? e.depart : e.arrive))
      if (options.stairsFree) entrances = entrances.filter(e => !e.stairs)
      if (!entrances.length) return { error: fail('stair-entrance') }
      return { place, links: entrances.map(entrance => ({ node: graph.nodeAt(entrance.point), score: 0, distance: 0, via: { entrance } })).filter(l => l.node) }
    }
    const point = end.point
    if (!validPoint(point)) return { error: fail('invalid-point') }
    const canReach = options.canReach ?? (() => true)
    // The connector between the point and its join must be reachable, and for a
    // stairs-free route also step-free (checked separately from reachability).
    const stepFree = (a, b) => !options.stairsFree || dist(a, b) < 1e-6 || !!options.stepFreeEdge?.(a, b)
    if (policy?.inside && !policy.inside(point)) return { error: fail('outside-service-area') }
    const reach = role === 'start'
      ? ({ on }) => offPathAllowed(point, on) && canReach(on, point) && stepFree(point, on)
      : ({ on }) => offPathAllowed(on, point) && canReach(point, on) && stepFree(on, point)
    // Via a detour waypoint: point → waypoint, then waypoint → join (or reversed).
    const reachVia = options.canReach && {
      toWaypoint: w => offPathAllowed(point, w) && (role === 'start' ? canReach(w, point) && stepFree(point, w) : canReach(point, w) && stepFree(w, point)),
      fromWaypoint: (w, on) => offPathAllowed(w, on) && (role === 'start' ? canReach(on, w) && stepFree(w, on) : canReach(w, on) && stepFree(on, w)),
      // One step of the outward search: `inner` is nearer the point, and the walker
      // goes inner → outer when leaving it, outer → inner when arriving.
      step: (inner, outer) => offPathAllowed(inner, outer) && (role === 'start' ? canReach(outer, inner) && stepFree(inner, outer) : canReach(inner, outer) && stepFree(outer, inner)),
    }
    const { joins, code } = joinsFor(point, reach, reachVia, options.maxDistance ?? MAX_JOIN, slack)
    if (!joins.length) return { error: fail(code) }
    const links = []
    for (const join of joins) {
      const { edge, on, t, gap } = join
      for (const [node, endPoint, fraction] of [[edge.node, edge.a, t], [edge.to, edge.b, 1 - t]]) {
        // On a one-way edge, a start may only head to its far end, a finish come from its near end.
        if (edge.oneway && node !== (role === 'start' ? edge.oneway.to : edge.oneway.from)) continue
        const allowed = role === 'start' ? partialAllowed(on, endPoint, options) : partialAllowed(endPoint, on, options)
        if (!allowed) continue
        const partial = edge.distance * fraction
        links.push({ node, score: gap * OFF_PATH_WEIGHT + partial, distance: gap + partial, via: { join } })
      }
    }
    return { point, joins, links }
  }

  function search(starts, finishes, options) {
    const best = new Map(), previous = new Map(), seed = new Map(), heap = new Heap()
    for (const link of starts) {
      if (link.score < (best.get(link.node) ?? Infinity)) {
        best.set(link.node, link.score)
        seed.set(link.node, link)
        heap.push({ node: link.node, score: link.score })
      }
    }
    const targets = new Map()
    for (const link of finishes) {
      const list = targets.get(link.node) ?? []
      list.push(link)
      targets.set(link.node, list)
    }
    let found = null
    const done = new Set()
    while (heap.size) {
      const { node, score } = heap.pop()
      if (done.has(node) || score > best.get(node)) continue
      if (found && score >= found.score) break
      done.add(node)
      for (const link of targets.get(node) ?? []) {
        const total = score + link.score
        if (!found || total < found.score) found = { node, score: total, finish: link }
      }
      for (const { to, distance, edge } of graph.adjacency.get(node)) {
        if (options.stairsFree && !options.stepFreeEdge?.(graph.nodes.get(node).point, graph.nodes.get(to).point)) continue
        const next = score + distance
        if (next < (best.get(to) ?? Infinity)) {
          best.set(to, next)
          previous.set(to, { node, edge })
          seed.delete(to)
          heap.push({ node: to, score: next })
        }
      }
    }
    if (!found) return null
    // Walk back to the start link.
    const nodes = [found.node], edges = []
    let current = found.node
    while (previous.has(current)) {
      const step = previous.get(current)
      nodes.unshift(step.node)
      edges.unshift(step.edge)
      current = step.node
    }
    return { ...found, nodes, edges, start: seed.get(current) }
  }

  function describe({ points, legs, destinationName, entrance }) {
    const instructions = []
    // Routing-only connectors (to a side door) are part of arriving, not a path to follow.
    for (const leg of legs.filter(l => l.kind !== 'connector')) {
      if (instructions.at(-1)?.name === leg.name) instructions.at(-1).length += leg.distance
      else instructions.push({ name: leg.name, length: leg.distance })
    }
    const steps = instructions
      .filter(leg => leg.length >= 0.5)
      .map(leg => (leg.name ? `Follow ${leg.name} for ${Math.round(leg.length)} m.` : `Walk ${Math.round(leg.length)} m to the path.`))
    const by = entrance?.label ? ` by the ${entrance.label.toLowerCase()}` : ''
    steps.push(destinationName ? `Arrive at ${destinationName}${by}.` : 'Arrive at your destination.')
    return { points, legs, steps }
  }

  /** The best route for a request: { from, to, options }. */
  function route(request) {
    const requestId = ++requests
    const first = routeWith(request, JOIN_SLACK)
    // Preferring paths limits which joins compete; when that finds no route, try
    // every reachable join before giving up.
    const pointEnds = request?.from?.point || request?.to?.point
    const result = !first.ok && pointEnds && ['no-route', 'no-step-free-path'].includes(first.code)
      ? { ...routeWith(request, Infinity), widened: true }
      : first
    return { ...result, requestId, graphVersion: graph.version,
      ...(result.ok ? { preference: { offPathWeight: OFF_PATH_WEIGHT, joinSlack: result.widened ? null : JOIN_SLACK } } : {}) }
  }

  function routeWith({ from, to, options = {} } = {}, slack) {
    const start = resolve(from, 'start', options, slack)
    if (start.error) return start.error
    const finish = resolve(to, 'finish', options, slack)
    if (finish.error) return finish.error
    const destination = finish.place
      ? { placeId: finish.place.id, name: finish.place.name }
      : { point: finish.point }
    const result = (points, legs, extra = {}) => {
      const clean = tidy(points)
      const entrance = extra.entranceId && finish.place?.entrances.find(e => e.id === extra.entranceId)
      return { ok: true, worldId: CAMPUS, ...describe({ points: clean, legs, destinationName: destination.name, entrance }), distance: polylineLength(clean), destination, stairsFree: !!options.stairsFree, ...extra }
    }

    // Already there: a place to itself through one shared entrance.
    if (start.place && finish.place) {
      const shared = start.links.find(s => finish.links.some(f => f.node === s.node))
      if (shared) return result([shared.via.entrance.point], [], { entranceId: shared.via.entrance.id, arrived: true })
    }
    // A short reachable hop straight to the destination.
    if (start.point) {
      const targets = finish.place ? finish.links.map(l => l.via.entrance.point) : [finish.point]
      for (const target of targets) {
        const hop = dist(start.point, target)
        const limit = finish.place ? DIRECT_HOP : 3
        if (hop > limit) continue
        const reachable = finish.place ? options.canReach?.(target) ?? true : options.canReach?.(target, start.point) ?? true
        if (!reachable || (options.stairsFree && !options.stepFreeEdge?.(start.point, target))) continue
        const entrance = finish.links?.find(l => l.via.entrance?.point === target)?.via.entrance
        return result([start.point, target], [{ name: null, distance: hop }], entrance ? { entranceId: entrance.id } : {})
      }
    }

    let best = null
    const found = search(start.links, finish.links, options)
    if (found) best = { score: found.score, found }
    // Both ends join the same edge: walk straight along it.
    if (start.joins && finish.joins) for (const a of start.joins) for (const b of finish.joins) {
      if (a.edge !== b.edge || waypointsOf(a).length || waypointsOf(b).length || !partialAllowed(a.on, b.on, options)) continue
      // Along a one-way edge only forwards: the finish must lie beyond the start.
      if (a.edge.oneway && (a.edge.oneway.from === a.edge.node ? b.t < a.t : b.t > a.t)) continue
      const score = (a.gap + b.gap) * OFF_PATH_WEIGHT + dist(a.on, b.on)
      if (!best || score < best.score) best = { score, direct: { a, b } }
    }
    if (!best) return fail(options.stairsFree ? 'no-step-free-path' : 'no-route')

    if (best.direct) {
      const { a, b } = best.direct
      return result([start.point, a.on, b.on, finish.point], [
        { name: null, distance: a.gap }, { name: a.edge.name, distance: dist(a.on, b.on) }, { name: null, distance: b.gap },
      ])
    }
    const { nodes, edges, start: first, finish: last } = best.found
    const pointsOf = nodes.map(id => graph.nodes.get(id).point)
    const head = [], tail = [], headLegs = [], tailLegs = []
    if (first.via.join) {
      const { join } = first.via
      head.push(first.via.origin ?? start.point, ...waypointsOf(join), join.on)
      headLegs.push({ name: null, distance: join.gap }, { name: join.edge.name, distance: first.distance - join.gap, width: join.edge.width })
    }
    if (last.via.join) {
      const { join } = last.via
      tail.push(join.on, ...waypointsOf(join).reverse(), finish.point)
      tailLegs.push({ name: join.edge.name, distance: last.distance - join.gap, width: join.edge.width }, { name: null, distance: join.gap })
    }
    const legs = [...headLegs, ...edges.map(edge => ({ name: edge.name, distance: edge.distance, kind: edge.kind, width: edge.width })), ...tailLegs]
    const extra = last.via.entrance ? { entranceId: last.via.entrance.id } : {}
    const out = result([...head, ...pointsOf, ...tail], legs, extra)
    if (first.via.portal) {
      const { world, id, label, worldName } = first.via.portal
      out.portal = { world, id, label }
      out.steps = [`Leave ${worldName ?? world} by the ${label.toLowerCase()}.`, ...out.steps]
    }
    return out
  }

  /** Metres from `point` to the nearest path edge. */
  function distanceToPaths(point) {
    let best = Infinity
    for (const edge of graph.edges) {
      const dx = edge.b[0] - edge.a[0], dz = edge.b[1] - edge.a[1], l2 = dx * dx + dz * dz
      const t = l2 ? Math.max(0, Math.min(1, ((point[0] - edge.a[0]) * dx + (point[1] - edge.a[1]) * dz) / l2)) : 0
      best = Math.min(best, Math.hypot(point[0] - edge.a[0] - t * dx, point[1] - edge.a[1] - t * dz))
    }
    return best
  }

  return {
    route, distanceToPaths, graph,
    /** Sets the doors out of interior worlds (see `portals` above). */
    setPortals(next) { portals = next ?? {} },
    /** Sets where off-path walking is allowed (see `policy` above). */
    setPolicy(next) { policy = next },
    get policy() { return policy },
  }
}
