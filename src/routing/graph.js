import { dist, keyOf, pointOf, projectOntoSegment } from './geometry.js'

// The pedestrian routing graph. Built once from the campus paths (which are also
// drawn) and routing-only connectors (which are not), plus the terminal points
// routes must be able to start or end at (entrances). Paths split at every shared
// point, every crossing and every terminal on them. A path end that stops within
// SNAP metres of another path joins it there.

/** Path ends this close to another path join it (T-junctions). Larger gaps need a connector. */
export const SNAP = 0.25
const EPS = 1e-9

const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]]

/**
 * @param {{ paths: {name, kind, width, points, segmentWidths?, oneway?}[],
 *           connectors?: {name, points}[], terminals?: [x, z][] }} data
 */
export function buildRoutingGraph({ paths, connectors = [], terminals = [] }) {
  const routed = [
    ...paths.filter(path => path.kind !== 'external').map(path => ({ ...path, source: 'path' })),
    ...connectors.map(c => ({ ...c, kind: 'connector', width: c.width ?? 2, source: 'connector' })),
  ]
  const segments = routed.flatMap(path => path.points.slice(1).map((b, i) => ({
    a: path.points[i], b, path, width: path.segmentWidths?.[i] ?? path.width,
  })))
  const onSegment = segments.map(() => [])
  const snaps = []
  const candidates = [...routed.flatMap(path => path.points), ...terminals]
  // Crossings, with a small tolerance at the segment ends.
  for (let i = 0; i < segments.length; i++) {
    const first = segments[i], r = minus(first.b, first.a)
    for (let j = i + 1; j < segments.length; j++) {
      const second = segments[j], s = minus(second.b, second.a), denominator = cross(r, s)
      if (Math.abs(denominator) < EPS) continue
      const gap = minus(second.a, first.a)
      const t = cross(gap, s) / denominator, u = cross(gap, r) / denominator
      if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) candidates.push([first.a[0] + r[0] * t, first.a[1] + r[1] * t])
    }
  }
  // T-junctions: a path end within SNAP of another path's segment splits it there.
  for (const path of routed) for (const end of [path.points[0], path.points.at(-1)]) {
    segments.forEach((segment, index) => {
      if (segment.path === path) return
      const { point } = projectOntoSegment(end, segment.a, segment.b)
      const gap = dist(end, point)
      if (gap > 1e-6 && gap <= SNAP) { onSegment[index].push(point); snaps.push({ from: end, to: point, path: path.name }) }
    })
  }

  const nodes = new Map(), adjacency = new Map(), edgeByPair = new Map()
  const node = p => {
    const id = keyOf(p)
    if (!nodes.has(id)) { nodes.set(id, { id, point: pointOf(id) }); adjacency.set(id, []) }
    return id
  }
  const duplicates = []
  function link(a, b, path, width) {
    const from = node(a), to = node(b)
    if (from === to) return
    const pair = from < to ? `${from}|${to}` : `${to}|${from}`
    const distance = dist(pointOf(from), pointOf(to))
    const existing = edgeByPair.get(pair)
    if (existing) {
      duplicates.push({ pair, names: [existing.name, path.name] })
      return
    }
    const edge = { id: edgeByPair.size, node: from < to ? from : to, to: from < to ? to : from, distance, name: path.name, kind: path.kind, width, source: path.source }
    edge.a = pointOf(edge.node)
    edge.b = pointOf(edge.to)
    // A one-way path is walked only in the order of its points.
    if (path.oneway) edge.oneway = { from, to }
    edgeByPair.set(pair, edge)
    adjacency.get(from).push({ to, distance, name: path.name, edge })
    if (!path.oneway) adjacency.get(to).push({ to: from, distance, name: path.name, edge })
  }
  segments.forEach((segment, index) => {
    const { a, b } = segment, length = dist(a, b)
    if (length < 1e-6) return
    const own = [...candidates, ...onSegment[index]].filter(p => {
      const { point } = projectOntoSegment(p, a, b)
      return dist(p, point) < 1e-6 && Math.abs(dist(a, p) + dist(p, b) - length) < 1e-6
    })
    const split = [...new Map(own.map(p => [keyOf(p), p])).values()].sort((p, q) => dist(a, p) - dist(a, q))
    for (let i = 1; i < split.length; i++) link(split[i - 1], split[i], segment.path, segment.width)
  })
  // One link per snapped end, even where overlapping paths offer the same point.
  const snapped = new Set()
  for (const { from, to, path } of snaps) {
    const id = keyOf(from) + '>' + keyOf(to)
    if (snapped.has(id)) continue
    snapped.add(id)
    link(from, to, { name: path, kind: 'connector', source: 'snap' }, 2)
  }

  const edges = [...edgeByPair.values()]
  // A coarse grid for finding the edges near a point.
  const cell = 24, grid = new Map()
  for (const edge of edges) {
    const [x0, x1] = [Math.min(edge.a[0], edge.b[0]), Math.max(edge.a[0], edge.b[0])]
    const [z0, z1] = [Math.min(edge.a[1], edge.b[1]), Math.max(edge.a[1], edge.b[1])]
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++)
      for (let gz = Math.floor(z0 / cell); gz <= Math.floor(z1 / cell); gz++) {
        const k = `${gx},${gz}`
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(edge)
      }
  }
  /** Edges with some part within `radius` of `point`, nearest first, with the projection. */
  function edgesNear(point, radius) {
    const found = new Set(), out = []
    const reach = Math.ceil(radius / cell)
    const cx = Math.floor(point[0] / cell), cz = Math.floor(point[1] / cell)
    for (let gx = cx - reach; gx <= cx + reach; gx++) for (let gz = cz - reach; gz <= cz + reach; gz++)
      for (const edge of grid.get(`${gx},${gz}`) ?? []) {
        if (found.has(edge)) continue
        found.add(edge)
        const { point: on, t } = projectOntoSegment(point, edge.a, edge.b)
        const gap = dist(point, on)
        if (gap <= radius) out.push({ edge, on, t, gap })
      }
    return out.sort((p, q) => p.gap - q.gap)
  }
  // A short fingerprint of the graph, carried by routes so stale ones can be told apart.
  let hash = 2166136261
  for (const edge of edges) for (const ch of `${edge.node}|${edge.to}|${edge.oneway ? 1 : 0};`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  const version = (hash >>> 0).toString(16)
  return { nodes, adjacency, edges, duplicates, snaps, edgesNear, version, nodeAt: p => (nodes.has(keyOf(p)) ? keyOf(p) : null) }
}
