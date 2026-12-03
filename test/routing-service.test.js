import assert from 'node:assert/strict'
import test from 'node:test'
import { placeById, places, router, routingGraph } from '../src/places.js'
import { buildRoutingGraph, SNAP } from '../src/routing/graph.js'
import { createRouter } from '../src/routing/query.js'
import { validateRoutingGraph } from '../src/routing/validate.js'
import { polylineLength } from '../src/routing/geometry.js'

const terminals = places.flatMap(p => p.entrances.map(e => e.point))

test('the campus routing graph is one piece with every entrance on it and no unjoined path ends', () => {
  const report = validateRoutingGraph(routingGraph, { terminals })
  assert.equal(report.components, 1)
  assert.deepEqual(report.missingTerminals, [])
  assert.equal(report.degenerate.length, 0)
  assert.deepEqual(report.nearMisses, [], 'path ends that stop 0.25–2 m short of another path')
  // The Medical footpath is drawn over two stretches of the Main avenue; the graph keeps one edge each.
  const checked = validateRoutingGraph(routingGraph, { terminals, allowedDuplicates: ['Main avenue / Medical footpath'] })
  assert.equal(checked.ok, true, JSON.stringify({ duplicates: checked.duplicates, nearMisses: checked.nearMisses }))
  assert.equal(checked.allowedDuplicates, 2)
})

test('named routes are the true shortest over every allowed pair of entrances', () => {
  // Floyd–Warshall over the graph as an independent check of the router's search.
  const ids = [...routingGraph.nodes.keys()], index = new Map(ids.map((id, i) => [id, i])), n = ids.length
  const d = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)))
  for (const edge of routingGraph.edges) {
    const i = index.get(edge.node), j = index.get(edge.to)
    d[i][j] = d[j][i] = Math.min(d[i][j], edge.distance)
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const dik = d[i][k]; if (dik === Infinity) continue; for (let j = 0; j < n; j++) if (dik + d[k][j] < d[i][j]) d[i][j] = dik + d[k][j] }
  for (const a of places) for (const b of places) {
    if (a === b) continue
    const result = router.route({ from: { placeId: a.id }, to: { placeId: b.id } })
    assert.ok(result.ok, `${a.id} to ${b.id}`)
    let best = Infinity
    for (const s of a.entrances.filter(e => e.depart)) for (const f of b.entrances.filter(e => e.arrive))
      best = Math.min(best, d[index.get(routingGraph.nodeAt(s.point))][index.get(routingGraph.nodeAt(f.point))])
    assert.ok(Math.abs(result.distance - best) < 1e-6, `${a.id} to ${b.id}: ${result.distance} vs ${best}`)
    assert.ok(Math.abs(result.distance - polylineLength(result.points)) < 1e-6, 'distance is the unrounded drawn length')
    assert.ok(Math.abs(result.legs.reduce((t, l) => t + l.distance, 0) - result.distance) < 1e-6, 'legs add up')
    assert.match(result.steps.at(-1), /^Arrive at /)
  }
})

test('Block B\'s side entrance is a way in, never a way out, and has a step', () => {
  const blockB = placeById.get('block-b'), side = blockB.entrances.find(e => e.id === 'side')
  assert.ok(side && side.arrive && !side.depart && side.stairs)
  // From right outside it, the route goes in at the side, not round to the front.
  const outside = [side.point[0] + 1.6, side.point[1] + 0.4]
  const inSide = router.route({ from: { point: outside }, to: { placeId: 'block-b' } })
  assert.ok(inSide.ok && inSide.entranceId === 'side' && inSide.distance < 10, `${inSide.entranceId} ${inSide.distance}`)
  for (const other of places) {
    if (other.id === 'block-b') continue
    const out = router.route({ from: { placeId: 'block-b' }, to: { placeId: other.id } })
    const [x, z] = out.points[0]
    assert.ok(Math.hypot(x - side.point[0], z - side.point[1]) > 1, `leaving for ${other.id} does not use the side door`)
  }
  assert.equal(router.route({ from: { point: outside }, to: { placeId: 'block-b' }, options: { stairsFree: true, stepFreeEdge: () => true } }).code, 'stair-entrance')
})

test('the router answers unusable requests with a reason', () => {
  const to = { placeId: 'library' }
  assert.equal(router.route({ from: { point: [15.8, 21.2], worldId: 'block-b' }, to }).code, 'unsupported-world')
  assert.equal(router.route({ from: { point: [NaN, 0] }, to }).code, 'invalid-point')
  assert.equal(router.route({ from: { point: [100, -400] }, to }).code, 'outside-service-area')
  assert.equal(router.route({ from: { point: placeById.get('gate').entrance }, to, options: { canReach: () => false } }).code, 'no-reachable-connector')
  assert.equal(router.route({ from: { placeId: 'nowhere' }, to }).code, 'unknown-place')
  assert.equal(router.route({ from: { placeId: 'gate' }, to: { placeId: 'gym' }, options: { stairsFree: true, stepFreeEdge: () => false } }).code, 'no-step-free-path')
})

test('the graph builder joins crossings and near T-junctions and drops duplicate edges', () => {
  const lane = (name, points) => ({ name, kind: 'walk', width: 3, points })
  const graph = buildRoutingGraph({
    paths: [
      lane('Long', [[0, 0], [20, 0]]),
      lane('Cross', [[10, -5], [10, 5]]),
      // Stops 0.2 m short of Long: joined.
      lane('Tee', [[5, 8], [5, SNAP - 0.05]]),
      // Stops 1 m short of Long: left for review.
      lane('Short', [[15, 8], [15, 1]]),
      lane('Copy', [[0, 0], [10, 0]]),
    ],
  })
  assert.deepEqual([...new Set(graph.duplicates.map(d => d.names.join('/')))], ['Long/Copy'], 'Copy repeats Long')
  assert.ok(graph.nodeAt([10, 0]), 'the crossing is a node')
  assert.ok(graph.nodeAt([5, 0]), 'the tee end splits Long')
  const report = validateRoutingGraph(graph)
  assert.equal(report.components, 2, 'Short is not joined')
  assert.equal(report.nearMisses.length, 1)
  assert.equal(report.nearMisses[0].edge, 'Long')
  const r = createRouter(graph, { places: [] }).route({ from: { point: [5, 8] }, to: { point: [20, 0] } })
  assert.ok(r.ok && Math.abs(r.distance - (8 + 15)) < 0.5, `${r.distance}`)
})

// Detours longer than 2.5× the straight line (and over 60 m) need a reason. A
// verified exception has a physical cause. An unresolved one waits on a map
// decision: it has a distance ceiling it must not grow past and a review date, after
// which this test fails until someone decides (docs/route-fix-plan.md).
const verifiedDetours = {
  'block-a|gate-2': 'Gate 2 opens onto Kursi Road outside the campus wall; inside, the way goes round.',
  'block-b|gate-2': 'Gate 2 opens onto Kursi Road outside the campus wall.',
  'gate|gate-2': 'The two gates are joined only by Kursi Road, outside the wall.',
  'block-f|block-n': 'Block F and the OPD stand between them.',
  'block-f|opd': 'Block F stands between them (checked against the model).',
  'library|opd': 'Block F and the OPD stand between them (checked against the model).',
}
const reviewBy = '2027-03-01'
const unresolvedDetours = {
  'admin-block|block-a': { ceiling: 95, reason: 'Whether the avenue door is shared is unconfirmed.' },
  'boys-hostel-north|girls-hostel': { ceiling: 575, reason: 'Hostel quarter roads in OpenStreetMap are unconfirmed.' },
  'boys-hostel-north|boys-hostel-south': { ceiling: 305, reason: 'Hostel quarter roads in OpenStreetMap are unconfirmed.' },
  'boys-hall-4|girls-hostel': { ceiling: 900, reason: 'The Hall 4 to South Complex link is unresolved.' },
  'boys-hall-4|boys-hostel-south': { ceiling: 630, reason: 'The Hall 4 to South Complex link is unresolved.' },
  'boys-hall-4|boys-hostel-north': { ceiling: 485, reason: 'Hostel quarter roads in OpenStreetMap are unconfirmed.' },
  'boys-hall-4|gate-3': { ceiling: 560, reason: 'The Hall 4 to South Complex link is unresolved.' },
}
const approvedDetours = { ...verifiedDetours, ...unresolvedDetours }

test('unresolved detours stay under their ceilings and are reviewed by their date', () => {
  assert.ok(new Date().toISOString().slice(0, 10) <= reviewBy, `unresolved detours were due for review by ${reviewBy}`)
  for (const [pair, { ceiling }] of Object.entries(unresolvedDetours)) {
    const [a, b] = pair.split('|')
    const worst = Math.max(router.route({ from: { placeId: a }, to: { placeId: b } }).distance, router.route({ from: { placeId: b }, to: { placeId: a } }).distance)
    assert.ok(worst <= ceiling, `${pair}: ${Math.round(worst)} m is over its ${ceiling} m ceiling`)
  }
})

test('every long detour is fixed or has an approved reason, and the drive crossings keep routes short', () => {
  const unexplained = [], stale = new Set(Object.keys(approvedDetours))
  for (const a of places) for (const b of places) {
    if (a.id >= b.id) continue
    const there = router.route({ from: { placeId: a.id }, to: { placeId: b.id } }).distance
    const back = router.route({ from: { placeId: b.id }, to: { placeId: a.id } }).distance
    const straight = Math.hypot(a.entrance[0] - b.entrance[0], a.entrance[1] - b.entrance[1])
    const worst = Math.max(there, back), pair = `${a.id}|${b.id}`
    if (worst > 60 && worst / Math.max(straight, 1) > 2.5) {
      stale.delete(pair)
      if (!approvedDetours[pair]) unexplained.push(`${pair} ${Math.round(worst)} m vs ${Math.round(straight)} m`)
    }
  }
  assert.deepEqual(unexplained, [])
  assert.deepEqual([...stale], [], 'approved exceptions that no longer detour should be removed')
  const budget = (a, b, metres) => {
    for (const [from, to] of [[a, b], [b, a]]) {
      const d = router.route({ from: { placeId: from }, to: { placeId: to } }).distance
      assert.ok(d <= metres, `${from} to ${to}: ${Math.round(d)} m > ${metres} m`)
    }
  }
  budget('medical', 'opd', 30)
  budget('block-n', 'laundry', 40)
  budget('block-n', 'gym', 50)
})
