import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoute, placeById, places, routingGraph } from '../src/places.js'
import { buildNavigation, createNavigationSession, matchOnRoute, maneuverText, NOW_AT, PREPARE_AT } from '../src/navigation-session.js'

const isJunction = point => {
  const id = routingGraph.nodeAt(point)
  return !!id && routingGraph.adjacency.get(id).length >= 3
}
const pose = ([x, z]) => ({ x, z, grounded: true })

test('cutting a straight run into pieces changes neither the maneuvers nor the match', () => {
  const plain = buildNavigation({ points: [[0, 0], [100, 0], [100, 20]] })
  const pieces = [[0, 0]]
  for (let x = 10; x <= 100; x += 10) pieces.push([x, 0])
  pieces.push([100, 20])
  const cut = buildNavigation({ points: pieces })
  assert.deepEqual(cut.maneuvers.map(m => [m.station, m.label]), plain.maneuvers.map(m => [m.station, m.label]))
  for (const [point, last] of [[[90, 1], 85], [[42, -1], 40]]) {
    assert.ok(Math.abs(matchOnRoute(cut, point, last).station - matchOnRoute(plain, point, last).station) < 1e-9)
  }
})

test('matching scores the projected station: it stays near the last match but allows stepping back', () => {
  const nav = buildNavigation({ points: [[0, 0], [100, 0], [100, 20]] })
  assert.equal(matchOnRoute(nav, [89, 0], 90).station, 89, 'a step back is followed')
  // A jump far behind the last match is not taken locally; the walker reads as off the route.
  assert.ok(matchOnRoute(nav, [10, 0], 90).gap > 50)
  assert.equal(matchOnRoute(nav, [10, 0], 90, { global: true }).station, 10, 'a global match recovers')
})

test('a maneuver stays until the walker is past the corner, and bends are measured over a distance', () => {
  const session = createNavigationSession({ points: [[0, 0], [10, 0], [10, 10]] }, { name: 'Library' })
  let t = 0
  const step = p => session.update(pose(p), (t += 125))
  step([2, 0])
  assert.equal(step([9.5, 0]).maneuver?.label, 'Turn right', 'still shown half a metre before the corner')
  assert.equal(step([10, 4]).maneuver, null, 'done once on the outgoing leg')
  // A gradual quarter turn to the left made of 9° steps is one cue.
  const arc = []
  for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 20; arc.push([40 + 30 * Math.sin(a), 30 * Math.cos(a) - 30]) }
  const nav = buildNavigation({ points: [[0, 0], [40, 0], ...arc.slice(1), [70, -60]] })
  assert.deepEqual(nav.maneuvers.map(m => m.label), ['Turn left'])
})

test('cues read continue, then prepare, then turn now, naming the path turned onto', () => {
  const route = { points: [[0, 0], [0, -100], [40, -100]], legs: [{ name: 'Main avenue', distance: 100 }, { name: 'Library walk', distance: 40 }] }
  const session = createNavigationSession(route, { name: 'Library' })
  let t = 0
  const at = p => session.update(pose(p), (t += 125))
  for (let z = -1; z > -40; z -= 1) at([0, z])
  const far = at([0, -40])
  assert.equal(far.phase, 'continue')
  assert.equal(far.instruction, 'Continue along Main avenue · 60 m')
  for (let z = -45; z >= -80; z -= 5) at([0, z])
  const soon = at([0, -100 + PREPARE_AT - 5])
  assert.equal(soon.phase, 'prepare')
  assert.equal(soon.instruction, 'In 25 m, turn right onto Library walk')
  for (let z = -76; z >= -100 + NOW_AT - 3; z -= 4) at([0, z])
  const now = at([0, -96])
  assert.equal(now.phase, 'now')
  assert.equal(now.instruction, 'Turn right onto Library walk')
  assert.equal(maneuverText({ label: 'Turn left', onto: 'Block F approach', from: 'Main avenue' }, 3, 'now'), 'Turn left towards Block F')
})

test('leaving the route replans after a moment and keeps the old route if replanning fails', () => {
  const route = { points: [[0, 0], [0, -100]] }
  const session = createNavigationSession(route, { name: 'Gate' })
  let t = 0, calls = 0
  const failing = () => { calls++; return null }
  session.update(pose([0, -10]), (t += 125), { plan: failing })
  // Five metres off is within the corridor: still on the route.
  assert.equal(session.update(pose([5, -12]), (t += 125), { plan: failing }).state, 'navigating')
  for (let i = 0; i < 9; i++) session.update(pose([12, -14]), (t += 125), { plan: failing })
  assert.equal(session.state, 'off-route')
  assert.equal(session.route, route, 'the old route stays while replanning fails')
  const before = calls
  session.update(pose([12, -14]), (t += 125), { plan: failing })
  assert.equal(calls, before, 'failures back off instead of replanning every update')
  const fresh = { points: [[12, -14], [12, -60]] }
  t += 4000
  const view = session.update(pose([12, -14]), t, { plan: () => fresh })
  assert.ok(view.rerouted)
  assert.equal(session.route, fresh)
  assert.equal(view.state, 'navigating')
})

test('arrival needs the walker at the entrance, not just far along the route', () => {
  const session = createNavigationSession({ points: [[0, 0], [0, -20]] }, { name: 'Gym' }, { canArrive: () => true })
  let t = 0
  for (let z = -1; z >= -17; z -= 1) session.update(pose([0, z]), (t += 125))
  assert.notEqual(session.update(pose([6, -19]), (t += 125)).state, 'arrived')
  assert.equal(session.update(pose([0, -18.5]), (t += 125)).state, 'arrived')
})

test('walking every campus route from Gate 1 with a wobble arrives without leaving the route or skipping turns', () => {
  for (const place of places) {
    if (place.id === 'gate') continue
    const route = getRoute('gate', place.id)
    const session = createNavigationSession(route, { name: place.shortName }, { isJunction })
    const nav = session.navigation
    let t = 0, seen = new Set(), offRoute = false, first = null
    // Walk the polyline at 1.4 m/s, wobbling up to 1.5 m to the side, updating at 8 Hz.
    for (let d = 0; d <= nav.total + 1; d += 1.4 / 8) {
      const seg = nav.segments.find(s => d <= s.start + s.length) ?? nav.segments.at(-1)
      const f = Math.min(1, (d - seg.start) / seg.length)
      const nx = -(seg.b[1] - seg.a[1]) / seg.length, nz = (seg.b[0] - seg.a[0]) / seg.length
      const wobble = 1.5 * Math.sin(d / 7)
      const p = [seg.a[0] + (seg.b[0] - seg.a[0]) * f + nx * wobble, seg.a[1] + (seg.b[1] - seg.a[1]) * f + nz * wobble]
      const view = session.update(pose(p), (t += 125))
      first ??= view
      if (view.state === 'off-route') offRoute = true
      if (view.maneuver) seen.add(view.maneuver.station)
      if (view.state === 'arrived') break
    }
    assert.equal(offRoute, false, `${place.id}: stayed on the route`)
    assert.equal(session.state, 'arrived', `${place.id}: arrived`)
    for (const m of nav.maneuvers.filter(m => m.station > 3 && m.station < nav.total - 3))
      assert.ok(seen.has(m.station), `${place.id}: cue shown for the ${m.label} at ${Math.round(m.station)} m`)
    // A turn is only the opening instruction when it is close.
    if (/^(Turn|Bear|In )/.test(first.instruction)) assert.ok(first.ahead <= PREPARE_AT, `${place.id}: ${first.instruction}`)
  }
})

test('Gate 1 to Block F opens by following the avenue, not with a distant turn', () => {
  const route = getRoute('gate', 'block-f')
  const session = createNavigationSession(route, { name: 'Block F' }, { isJunction })
  const start = placeById.get('gate').entrance
  const view = session.update(pose([start[0] + 0.5, start[1]]), 0)
  assert.match(view.instruction, /^Continue along Main avenue/)
  // From a point just off the path, the short unnamed walk onto it takes the path's name.
  const nav = buildNavigation({ points: [[0, 0], [0, -3], [0, -50]], legs: [{ name: null, distance: 3 }, { name: 'Main avenue', distance: 47 }] })
  assert.equal(nav.nameAt(1), 'Main avenue')
})

test('the minimap draws only the part of the route still ahead brightly', async () => {
  const { routeAhead } = await import('../src/walk-minimap.js')
  const route = [[0, 0], [10, 0], [10, 10]]
  assert.deepEqual(routeAhead(route, 0), route)
  assert.deepEqual(routeAhead(route, 4), [[4, 0], [10, 0], [10, 10]])
  assert.deepEqual(routeAhead(route, 15), [[10, 5], [10, 10]])
  assert.deepEqual(routeAhead(route, 99), [[10, 10]])
})

test('a background replan runs one at a time, and a stale answer is discarded', async () => {
  const leave = (session, t) => { for (let i = 0; i < 9; i++) session.update(pose([14, -14]), (t += 125), { plan: slowPlan }); return t }
  let calls = 0, resolve
  const slowPlan = () => { calls++; return new Promise(r => { resolve = r }) }
  const session = createNavigationSession({ points: [[0, 0], [0, -100]] }, { name: 'Gate' })
  let t = 0
  session.update(pose([0, -10]), (t += 125))
  t = leave(session, t)
  assert.equal(session.state, 'off-route')
  assert.equal(calls, 1, 'one replan in flight')
  session.update(pose([14, -14]), (t += 125), { plan: slowPlan })
  assert.equal(calls, 1, 'no second replan while the first runs')
  resolve({ points: [[14, -14], [14, -60]] })
  await new Promise(r => setTimeout(r, 0))
  assert.ok(session.update(pose([14, -14]), (t += 125), { plan: slowPlan }).rerouted)
  // Stale: the route is replaced while a replan runs; its answer must not land.
  const other = createNavigationSession({ points: [[0, 0], [0, -100]] }, { name: 'Gate' })
  let u = 0
  other.update(pose([0, -10]), (u += 125))
  u = leave(other, u)
  const replacement = { points: [[0, 0], [30, 0]] }
  other.replace(replacement)
  resolve({ points: [[14, -14], [14, -60]] })
  await new Promise(r => setTimeout(r, 0))
  other.update(pose([2, 0]), (u += 125))
  assert.equal(other.route, replacement)
})

test('after repeated failed replans the session says it has no route, and recovers on the route', () => {
  const session = createNavigationSession({ points: [[0, 0], [0, -100]] }, { name: 'Gate' })
  let t = 0
  session.update(pose([0, -10]), (t += 125))
  for (let i = 0; i < 200 && session.state !== 'failed'; i++) session.update(pose([14, -14]), (t += 500), { plan: () => null })
  assert.equal(session.state, 'failed')
  assert.match(session.update(pose([14, -14]), (t += 500)).instruction, /^No route from here/)
  for (let z = -14; z >= -20; z--) session.update(pose([0, z]), (t += 125))
  assert.equal(session.state, 'navigating')
})
