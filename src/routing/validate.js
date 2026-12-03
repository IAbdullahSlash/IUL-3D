import { dist, keyOf, projectOntoSegment } from './geometry.js'

/**
 * Checks a routing graph for the faults that break routes: separate pieces,
 * duplicate or degenerate edges, terminals that are not on the graph, and dead
 * ends that stop just short of another path (a junction that was never joined).
 * `deadEnds` lists [x, z] path ends that are meant to stop (gates, aprons).
 */
export function validateRoutingGraph(graph, { terminals = [], deadEnds = [], review = [0.25, 2] } = {}) {
  const { nodes, adjacency, edges } = graph
  // Connected pieces.
  const seen = new Set(), components = []
  for (const id of nodes.keys()) {
    if (seen.has(id)) continue
    const piece = [], stack = [id]
    seen.add(id)
    while (stack.length) {
      const current = stack.pop()
      piece.push(current)
      for (const { to } of adjacency.get(current)) if (!seen.has(to)) { seen.add(to); stack.push(to) }
    }
    components.push(piece)
  }
  const degenerate = edges.filter(edge => edge.distance < 0.05)
  const missingTerminals = terminals.filter(t => !nodes.has(keyOf(t)))
  const allowed = new Set([...terminals, ...deadEnds].map(keyOf))
  // Dead ends (one neighbour) that are not terminals, within the review band of an edge they do not touch.
  const nearMisses = []
  for (const [id, links] of adjacency) {
    if (links.length !== 1 || allowed.has(id)) continue
    const point = nodes.get(id).point
    let best = null
    for (const edge of edges) {
      if (edge.node === id || edge.to === id) continue
      const gap = dist(point, projectOntoSegment(point, edge.a, edge.b).point)
      if (!best || gap < best.gap) best = { gap, edge: edge.name }
    }
    if (best && best.gap >= review[0] && best.gap <= review[1]) nearMisses.push({ point, ...best })
  }
  return {
    components: components.length,
    duplicates: graph.duplicates ?? [],
    degenerate,
    missingTerminals,
    nearMisses,
    ok: components.length === 1 && !degenerate.length && !missingTerminals.length && !(graph.duplicates?.length),
  }
}
