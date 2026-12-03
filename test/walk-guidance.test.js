import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoute, getRouteFromPoint, placeById } from '../src/places.js'
import { walkedFraction } from '../src/walk-guidance.js'
import { buildNavigation, createNavigationSession, matchOnRoute } from '../src/navigation-session.js'

test('a live route joins a pedestrian edge without changing the current position', () => {
  const landmarkRoute = getRoute('gate', 'block-d')
  const [a, b] = landmarkRoute.points.slice(2, 4)
  const position = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const route = getRouteFromPoint(position, 'block-d', () => true)
  assert.deepEqual(route.points[0], position)
  assert.deepEqual(route.points.at(-1), landmarkRoute.points.at(-1))
  assert.ok(route.distance < landmarkRoute.distance)
  assert.ok(buildNavigation(route).total - route.distance < 0.6)
})

test('a wrong turn uses the new path and routes to the corrected entrance', () => {
  const position = [-167, 8]
  for (const id of ['block-a', 'cafeteria']) {
    let probes = 0
    const route = getRouteFromPoint(position, id, () => ++probes > 1)
    assert.ok(probes > 1, 'a blocked connection is skipped')
    assert.deepEqual(route.points[0], position)
    const entrance = placeById.get(id).entrance
    assert.ok(Math.hypot(...route.points.at(-1).map((value, i) => value - entrance[i])) < 0.001)
  }
  assert.equal(getRouteFromPoint(position, 'cafeteria', () => false), null)
})

test('directions advance through junctions and arrival requires proximity to the entrance', () => {
  const route = { points: [[0, 0], [0, -15], [20, -15], [20, -29]] }
  const session = createNavigationSession(route, { name: 'Gym' })
  let t = 0
  const at = p => session.update({ x: p[0], z: p[1], grounded: true }, (t += 125))
  assert.equal(at([0, -7]).maneuver.label, 'Turn right')
  for (let x = 1; x <= 10; x++) at([x, -15])
  const second = at([10, -15])
  assert.equal(Math.round(second.remaining), 24)
  assert.equal(second.maneuver?.label ?? session.navigation.maneuvers[1].label, 'Turn left')
  for (let z = -16; z >= -25; z--) at([20, z])
  assert.notEqual(at([26, -29]).state, 'arrived', 'far to the side of the entrance')
  assert.equal(at([20, -28]).state, 'arrived')
})

test('crossing paths retain progress on the current leg', () => {
  const nav = buildNavigation({ points: [[0, 0], [0, -32], [26, -32], [26, -12], [-3, -12]] })
  assert.equal(matchOnRoute(nav, [0, -12], 8).station, 12)
  assert.ok(matchOnRoute(nav, [0, -12], 100).station > 90)
})

test('route progress clips only the portion of each segment already walked', () => {
  assert.equal(walkedFraction(10, 12, 10), 0)
  assert.equal(walkedFraction(17, 12, 10), 0.5)
  assert.equal(walkedFraction(24, 12, 10), 1)
})
