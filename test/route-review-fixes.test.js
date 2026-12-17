import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { buildNavigation, createNavigationSession, matchOnRoute } from '../src/navigation-session.js'
import { buildRoutingGraph } from '../src/routing/graph.js'
import { createRouter } from '../src/routing/query.js'
import { routePieces } from '../src/route-pieces.js'

// Fixtures from the second review (docs/route-review-2.md).
test('a dogleg keeps both turns and announces them together', () => {
  const nav = buildNavigation({ points: [[0, 0], [10, 0], [10, 4], [20, 4]] }, { isJunction: () => true })
  assert.deepEqual(nav.maneuvers.map(m => m.label), ['Turn right', 'Turn left'])
  assert.ok(nav.maneuvers[0].then)
})

test('both renderers can frame a route', () => {
  assert.match(readFileSync('src/plan.js', 'utf8'), /frameRoute\(points\)\{/)
  assert.match(readFileSync('src/scene.js', 'utf8'), /function frameRoute\(points\)/)
})

test('stairs-free checks the connector onto the path and every non-zero stretch', () => {
  const graph = buildRoutingGraph({ paths: [{ name: 'L', kind: 'walk', width: 3, points: [[0, 0], [100, 0]] }], terminals: [[0, 0]] })
  const router = createRouter(graph, { places: [{ id: 'end', name: 'End', entrances: [{ id: 'main', point: [0, 0], arrive: true, depart: true }] }] })
  const banned = { stairsFree: true, canReach: () => true, stepFreeEdge: () => false }
  assert.equal(router.route({ from: { point: [0, 5] }, to: { placeId: 'end' }, options: banned }).ok, false)
  assert.equal(router.route({ from: { point: [0.05, 0] }, to: { placeId: 'end' }, options: banned }).ok, false)
})

test('route pieces split where the ground height changes and sit above it', () => {
  const height = ([x]) => (x > 5 ? 0.36 : 0.17)
  const pieces = routePieces([[0, 0], [10, 0]], height)
  assert.ok(pieces.length >= 2)
  for (const p of pieces) for (let t = 0; t <= 1; t += 0.1) {
    const x = p.a[0] + (p.b[0] - p.a[0]) * t
    assert.ok(p.top >= height([x]) - 1e-9 || Math.abs(x - 5) < 0.6, `piece at ${x.toFixed(1)}`)
  }
})

test('a jump beyond plausible travel is not taken, and walking back restores the corner cue', () => {
  const nav = buildNavigation({ points: [[0, 0], [100, 0]] })
  assert.ok(matchOnRoute(nav, [10, 0], 90).jump > 50)
  const session = createNavigationSession({ points: [[0, 0], [20, 0], [20, 20], [40, 20]] }, { name: 'X' })
  let t = 0
  const at = p => session.update({ x: p[0], z: p[1] }, (t += 125))
  for (let x = 0; x <= 20; x++) at([x, 0])
  for (let z = 1; z <= 4; z++) at([20, z])
  for (let x = 20; x >= 17; x--) at([x, 0])
  assert.equal(at([17, 0]).maneuver?.label ?? session.navigation.maneuvers[0].label, 'Turn right')
  assert.match(at([17, 0]).instruction, /right/)
})

const lane = (name, points, extra = {}) => ({ name, kind: 'walk', width: 3, points, ...extra })
const placeAt = (id, point) => ({ id, name: id, entrances: [{ id: 'main', point, arrive: true, depart: true }] })

test('when the preferred nearby joins lead nowhere, the search widens instead of failing', () => {
  const graph = buildRoutingGraph({ paths: [lane('near', [[0, 0], [10, 0]]), lane('useful', [[0, 13], [20, 13]])], terminals: [[20, 13]] })
  const result = createRouter(graph, { places: [placeAt('end', [20, 13])] }).route({ from: { point: [0, 0] }, to: { placeId: 'end' }, options: { canReach: () => true } })
  assert.ok(result.ok, result.code)
  assert.equal(result.widened, true)
  assert.equal(result.preference.joinSlack, null)
})

test('a walker blocked from the path by a wall goes round it through an open waypoint', () => {
  const graph = buildRoutingGraph({ paths: [lane('L', [[-30, 0], [30, 0]])], terminals: [[30, 0]] })
  // A wall along z = -2.5 from x = -4 to 4 blocks the straight way up from [0, -5].
  const crossesWall = (p, q) => {
    if ((p[1] + 2.5) * (q[1] + 2.5) > 0) return false
    const x = p[0] + (-2.5 - p[1]) / (q[1] - p[1]) * (q[0] - p[0])
    return Math.abs(x) < 4
  }
  const canReach = (to, from = [0, -5]) => !crossesWall(from, to)
  const result = createRouter(graph, { places: [placeAt('end', [30, 0])] }).route({ from: { point: [0, -5] }, to: { placeId: 'end' }, options: { canReach } })
  assert.ok(result.ok, result.code)
  for (let i = 1; i < result.points.length; i++) assert.ok(!crossesWall(result.points[i - 1], result.points[i]), `leg ${i} avoids the wall`)
})

test('malformed requests and other worlds get a reason, not an exception', () => {
  const graph = buildRoutingGraph({ paths: [lane('L', [[0, 0], [10, 0]])], terminals: [[10, 0]] })
  const router = createRouter(graph, { places: [placeAt('end', [10, 0])] })
  for (const from of [{ point: 'oops' }, { point: [1, 2, 3] }, { point: [1] }, null]) assert.equal(router.route({ from, to: { placeId: 'end' } }).code, 'invalid-point')
  assert.equal(router.route(undefined).code, 'invalid-point')
  assert.equal(router.route({ from: { placeId: 'end', worldId: 'block-b' }, to: { placeId: 'end' } }).code, 'unsupported-world')
  const ok = router.route({ from: { point: [1, 1] }, to: { placeId: 'end' } })
  assert.ok(ok.ok && ok.requestId > 0 && typeof ok.graphVersion === 'string')
})

test('one-way paths are walked only forwards', () => {
  const graph = buildRoutingGraph({ paths: [lane('One', [[0, 0], [50, 0]], { oneway: true }), lane('Back', [[50, 0], [50, 20], [0, 20], [0, 0]])] })
  const router = createRouter(graph, { places: [] })
  assert.ok(router.route({ from: { point: [5, 1] }, to: { point: [45, 1] } }).distance < 45)
  assert.ok(router.route({ from: { point: [45, 1] }, to: { point: [5, 1] } }).distance > 90, 'backwards goes round the loop')
})

test('written directions name every turn, and Block B is reached by its front door now the side door is shut', async () => {
  const { getRoute, routingGraph, placeById } = await import('../src/places.js')
  const { itinerary } = await import('../src/navigation-session.js')
  const isJunction = point => { const id = routingGraph.nodeAt(point); return !!id && routingGraph.adjacency.get(id).length >= 3 }
  const route = getRoute('block-d', 'block-b')
  assert.equal(route.entranceId, 'main')
  const steps = itinerary(buildNavigation(route, { isJunction }), placeById.get('block-b').name, 'Main entrance')
  assert.deepEqual(steps, [
    'Follow Block D approach for 30 m.', 'Turn left onto Main avenue.', 'Follow Main avenue for 68 m.',
    'Turn right towards Block B.', 'Follow Block B approach for 17 m.', 'Arrive at Academic Block B by the main entrance.',
  ])
})

test('off-path walking follows an explicit policy: inside the campus, clear of avoided areas', async () => {
  const graph = buildRoutingGraph({ paths: [lane('L', [[0, 0], [40, 0]])], terminals: [[40, 0]] })
  const router = createRouter(graph, { places: [placeAt('end', [40, 0])] })
  const to = { placeId: 'end' }
  assert.ok(router.route({ from: { point: [10, 8] }, to }).ok)
  router.setPolicy({ inside: ([x, z]) => z < 20, avoid: [[[5, 2], [15, 2], [15, 6], [5, 6]]] })
  assert.equal(router.route({ from: { point: [10, 30] }, to }).code, 'outside-service-area')
  // The straight connector down from [10, 8] crosses the avoided strip; the route
  // joins further along instead, or not at all.
  const r = router.route({ from: { point: [10, 8] }, to, options: { canReach: () => true } })
  if (r.ok) assert.ok(Math.abs(r.points[1][0] - 10) > 4.9, JSON.stringify(r.points))
  // The campus installs its own policy: inside the campus outline.
  const { router: campus } = await import('../src/places.js')
  await import('../src/campus-site.js')
  assert.ok(campus.policy?.inside, 'campus policy installed')
  assert.equal(campus.route({ from: { point: [2000, 2000] }, to: { placeId: 'library' } }).code, 'outside-service-area')
})

test('from inside Block B, a route starts at a front door and says to leave by it', async () => {
  const { router, getRoute } = await import('../src/places.js')
  const { getBlockBPortals } = await import('../src/block-b-interior-layout.js')
  const doors = getBlockBPortals()
  router.setPortals({ 'block-b': doors.map(p => ({ id: p.id, label: p.label, exit: p.exterior.exitSpawn, worldName: 'Block B' })) })
  const r = router.route({ from: { point: [15.8, 21.2], worldId: 'block-b' }, to: { placeId: 'cafeteria' } })
  assert.ok(r.ok, r.code)
  assert.ok(['west', 'east'].includes(r.portal.id), 'leaves by a front door, never the side door')
  assert.match(r.steps[0], /^Leave Block B by the (west|east) entrance\.$/)
  const exit = doors.find(d => d.id === r.portal.id).exterior.exitSpawn
  assert.ok(Math.hypot(r.points[0][0] - exit[0], r.points[0][1] - exit[1]) < 0.01)
  // No longer than walking from that door's own campus side.
  assert.ok(r.distance <= getRoute('block-b', 'cafeteria').distance + 25)
  assert.equal(router.route({ from: { point: [0, 0], worldId: 'elsewhere' }, to: { placeId: 'cafeteria' } }).code, 'unsupported-world')
  router.setPortals({})
})

test('at a hairpin whose legs run a metre apart, a drifting walker stays on the leg being walked', async () => {
  const { getRoute, routingGraph } = await import('../src/places.js')
  const isJunction = p => { const id = routingGraph.nodeAt(p); return !!id && routingGraph.adjacency.get(id).length >= 3 }
  // These hostel routes turn round at a narrow fork (unconfirmed roads, W27A.05).
  for (const [from, to] of [['girls-old-hostel', 'gate-3'], ['boys-hostel-south', 'girls-hostel'], ['girls-hostel', 'boys-hostel-south']]) {
    for (const phase of [0, Math.PI]) {
      const session = createNavigationSession(getRoute(from, to), { name: to }, { isJunction })
      const nav = session.navigation
      assert.ok(nav.reversals.length, `${from} → ${to} has a hairpin`)
      let t = 0, worst = 0, off = false
      const seen = new Set()
      for (let d = 0; d <= nav.total + 1; d += 1.4 / 8) {
        const seg = nav.segments.find(s => d <= s.start + s.length) ?? nav.segments.at(-1)
        const f = Math.max(0, Math.min(1, (d - seg.start) / seg.length))
        const nx = -(seg.b[1] - seg.a[1]) / seg.length, nz = (seg.b[0] - seg.a[0]) / seg.length, w = 1.5 * Math.sin(d / 7 + phase)
        const view = session.update({ x: seg.a[0] + (seg.b[0] - seg.a[0]) * f + nx * w, z: seg.a[1] + (seg.b[1] - seg.a[1]) * f + nz * w, grounded: true }, (t += 125))
        if (view.state === 'arrived') break
        if (view.state === 'off-route') off = true
        if (view.maneuver) seen.add(view.maneuver.station)
        worst = Math.max(worst, Math.abs(view.progress - d))
      }
      assert.equal(off, false, `${from} → ${to}: stayed on the route`)
      assert.equal(session.state, 'arrived')
      assert.ok(worst < 6, `${from} → ${to}: progress within ${worst.toFixed(1)} m`)
      for (const m of nav.maneuvers.filter(m => m.station > 3 && m.station < nav.total - 3))
        assert.ok(seen.has(m.station), `${from} → ${to}: cue for the ${m.label} at ${Math.round(m.station)} m`)
    }
  }
})

// A walker drifting `w(d)` metres sideways at distance `d` along a navigation's polyline.
function drifting(nav, d, w) {
  const seg = nav.segments.find(s => d <= s.start + s.length) ?? nav.segments.at(-1)
  const f = Math.max(0, Math.min(1, (d - seg.start) / seg.length))
  const nx = -(seg.b[1] - seg.a[1]) / seg.length, nz = (seg.b[0] - seg.a[0]) / seg.length
  return { x: seg.a[0] + (seg.b[0] - seg.a[0]) * f + nx * w, z: seg.a[1] + (seg.b[1] - seg.a[1]) * f + nz * w, grounded: true }
}
// Walks `stations` in order and returns the worst gap between true and matched progress.
function walk(session, stations, w) {
  let t = 0, worst = 0
  for (const d of stations) {
    const view = session.update(drifting(session.navigation, d, w(d)), (t += 125))
    assert.notEqual(view.state, 'off-route', `on the route at ${d.toFixed(1)} m`)
    if (view.state === 'arrived') break
    worst = Math.max(worst, Math.abs(view.progress - d))
  }
  return worst
}
const steps = (from, to) => Array.from({ length: Math.round(Math.abs(to - from) / .175) + 1 }, (_, i) => from + Math.sign(to - from) * i * .175)

test('walking back through a hairpin follows the legs in reverse', () => {
  // Out 20 m, turn round at the tip, back 20 m with the legs 1.2 m apart at the
  // open end, then away at a right angle. The walker drifts up to 0.9 m.
  const points = [[0, 0], [0, -20], [1.2, -.4], [21.2, -.4]]
  assert.equal(buildNavigation({ points }).reversals.length, 1)
  const session = createNavigationSession({ points }, { name: 'X' })
  const worst = walk(session, [...steps(0, 34), ...steps(34, 4)], d => .9 * Math.sin(d / 3))
  assert.ok(worst < 2.5, `progress within ${worst.toFixed(1)} m out, round and back`)
})

test('hairpins in a row each turn at their own tip', () => {
  // A zigzag: four legs 1.2 m apart at their open ends, turning at three tips.
  const points = [[0, 0], [0, -20], [1.2, -.4], [2.4, -20.8], [3.6, -1.2], [23.6, -1.2]]
  const nav = buildNavigation({ points })
  assert.equal(nav.reversals.length, 3)
  const session = createNavigationSession({ points }, { name: 'X' })
  const worst = walk(session, steps(0, nav.total - 5), d => .9 * Math.sin(d / 3))
  assert.ok(worst < 2.5, `progress within ${worst.toFixed(1)} m through every tip`)
})

test('a drift outside the tip hold neither loses the turn nor undoes it', () => {
  // Reproductions from the Codex review: the match falls back within the 1.5 m
  // hysteresis band onto the incoming leg, the outgoing leg, or one then the other.
  const points = [[0, 0], [0, -20], [1.2, -.4], [21.2, -.4]]
  for (const drifts of [[[-5, -19]], [[5, -19.5]], [[5, -19.5], [4.7, -19.3]]]) {
    const session = createNavigationSession({ points }, { name: 'X' })
    const at = (ms, x, z) => session.update({ x, z }, ms)
    at(0, 0, -18)
    assert.equal(at(1500, 0, -20).progress, 20)
    drifts.forEach(([x, z], i) => at(2500 + 250 * i, x, z))
    const [x, z] = drifts.at(-1)
    // Walk the outgoing leg without re-entering the tip gate.
    for (let i = 1; i <= 10; i++) at(3000 + 1400 * i, .12 * i, -20 + 1.96 * i)
    const end = at(17300, 1.2, 0)
    assert.ok(Math.abs(end.progress - (20 + Math.hypot(1.2, 19.6))) < 1e-6, `drift to (${x}, ${z}): progress ${end.progress.toFixed(1)}`)
  }
})

test('after replanning fails near a hairpin, walking back onto either leg is found again', () => {
  // Reproduction from the Codex review: off the route beside the tip until
  // replanning gives up, then back onto the incoming leg and round the turn.
  const points = [[0, 0], [0, -20], [1.2, -.4], [21.2, -.4]]
  const session = createNavigationSession({ points }, { name: 'X' })
  let t = 0, view
  const go = (to, from) => {
    const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / .25))
    for (let i = 1; i <= n; i++) view = session.update({ x: from[0] + (to[0] - from[0]) * i / n, z: from[1] + (to[1] - from[1]) * i / n }, (t += 250), { plan: () => null })
  }
  view = session.update({ x: 0, z: -18 }, t)
  go([0, -20], [0, -18]); go([-7, -20], [0, -20]); go([-7, -15], [-7, -20])
  while (session.state !== 'failed') view = session.update({ x: -7, z: -15 }, (t += 250), { plan: () => null })
  go([0, -15], [-7, -15])
  assert.ok(Math.abs(view.progress - 15) < .5, `back on the incoming leg at ${view.progress.toFixed(1)} m`)
  go([0, -20], [0, -15]); go([.9, -5.3], [0, -20])
  assert.ok(Math.abs(view.progress - (20 + Math.hypot(.9, 14.7))) < .5, `round the turn at ${view.progress.toFixed(1)} m`)
})

test('found again at a hairpin tip from off the route, the walker is matched to the leg they leave along', async () => {
  // Reproduction from the Codex review: the tip belongs to both legs, so the
  // leg is unknown until the walker is clear of it.
  const { getRoute, routingGraph } = await import('../src/places.js')
  const isJunction = p => { const id = routingGraph.nodeAt(p); return !!id && routingGraph.adjacency.get(id).length >= 3 }
  // Off the route south of the tip, or north-west of it (found again 1.09 m from the tip).
  for (const [off, back] of [[[196, -69], [[[196, -58.875], 29], [[195, -59], 4]]], [[192.25, -49], [[[195, -59], 41]]]]) {
    const session = createNavigationSession(getRoute('girls-old-hostel', 'gate-3'), { name: 'Gate 3' }, { isJunction })
    let t = 0, view, at = [203, -58]
    const go = (to, n) => {
      const from = at
      for (let i = 1; i <= n; i++) view = session.update({ x: from[0] + (to[0] - from[0]) * i / n, z: from[1] + (to[1] - from[1]) * i / n }, (t += 250), { plan: () => null })
      at = to
    }
    session.update({ x: 203, z: -58 }, t)
    go([195, -59], 32); go(off, 40)
    while (session.state !== 'failed') view = session.update({ x: off[0], z: off[1] }, (t += 250), { plan: () => null })
    for (const [to, n] of back) go(to, n)
    go([208.5, -52.5], 60)
    assert.equal(view.state, 'navigating')
    assert.ok(Math.abs(view.progress - 47.9) < 1, `from ${off}: progress ${view.progress.toFixed(1)} on the outgoing leg`)
  }
})
