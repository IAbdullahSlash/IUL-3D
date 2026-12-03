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
  const fail = (code, detail) => ({ ok: false, code, ...(detail ? { detail } : {}) })

  /** Whether walking the stretch from → to along a path edge is allowed. */
  function partialAllowed(from, to, options) {
    if (dist(from, to) < 0.08) return true
    if (options.stairsFree) return !!options.stepFreeEdge?.(from, to)
    if (!options.canReach) return true
    // A short probe from the join toward the node checks the start of the stretch;
    // the rest is path geometry the graph vouches for.
    const sample = Math.min(1, 2 / dist(from, to))
    return options.canReach([from[0] + (to[0] - from[0]) * sample, from[1] + (to[1] - from[1]) * sample], from)
  }

  /** The reachable edge joins near `point` that may compete (within JOIN_SLACK of the nearest). */
  function joinsFor(point, reach, maxDistance) {
    const near = graph.edgesNear(point, maxDistance)
    if (!near.length) return { joins: [], code: 'outside-service-area' }
    const joins = []
    let limit = Infinity
    for (const join of near) {
      if (join.gap > limit) break
      if (!reach(join)) continue
      if (limit === Infinity) limit = join.gap + JOIN_SLACK
      joins.push(join)
    }
    return { joins, code: joins.length ? null : 'no-reachable-connector' }
  }

  // An end of the request as links into the graph: [{ node, score, distance, via }].
  function resolve(end, role, options) {
    if (end.placeId) {
      const place = placeById.get(end.placeId)
      if (!place) return { error: fail('unknown-place') }
      let entrances = place.entrances.filter(e => (role === 'start' ? e.depart : e.arrive))
      if (options.stairsFree) entrances = entrances.filter(e => !e.stairs)
      if (!entrances.length) return { error: fail('stair-entrance') }
      return { place, links: entrances.map(entrance => ({ node: graph.nodeAt(entrance.point), score: 0, distance: 0, via: { entrance } })).filter(l => l.node) }
    }
    const point = end.point
    if (!point || !point.every(Number.isFinite)) return { error: fail('invalid-point') }
    if ((end.worldId ?? CAMPUS) !== CAMPUS) return { error: fail('unsupported-world') }
    const canReach = options.canReach ?? (() => true)
    const reach = role === 'start' ? ({ on }) => canReach(on) : ({ on }) => canReach(point, on)
    const { joins, code } = joinsFor(point, reach, options.maxDistance ?? MAX_JOIN)
    if (!joins.length) return { error: fail(code) }
    const links = []
    for (const join of joins) {
      const { edge, on, t, gap } = join
      for (const [node, endPoint, fraction] of [[edge.node, edge.a, t], [edge.to, edge.b, 1 - t]]) {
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
  function route({ from, to, options = {} }) {
    const start = resolve(from, 'start', options)
    if (start.error) return start.error
    const finish = resolve(to, 'finish', options)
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
      if (a.edge !== b.edge || !partialAllowed(a.on, b.on, options)) continue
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
      head.push(start.point, join.on)
      headLegs.push({ name: null, distance: join.gap }, { name: join.edge.name, distance: first.distance - join.gap })
    }
    if (last.via.join) {
      const { join } = last.via
      tail.push(join.on, finish.point)
      tailLegs.push({ name: join.edge.name, distance: last.distance - join.gap }, { name: null, distance: join.gap })
    }
    const legs = [...headLegs, ...edges.map(edge => ({ name: edge.name, distance: edge.distance, kind: edge.kind })), ...tailLegs]
    return result([...head, ...pointsOf, ...tail], legs, last.via.entrance ? { entranceId: last.via.entrance.id } : {})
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

  return { route, distanceToPaths, graph }
}
