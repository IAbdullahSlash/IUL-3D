import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoute, getRouteFromPoint, placeById } from '../src/places.js'
import { buildGuidance, guidanceCue, locateOnRoute, turnInstruction, walkedFraction } from '../src/walk-guidance.js'

test('a live route joins a pedestrian edge without changing the current position', () => {
  const landmarkRoute = getRoute('gate', 'block-d')
  const [a, b] = landmarkRoute.points.slice(2, 4)
  const position = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const route = getRouteFromPoint(position, 'block-d', () => true)
  assert.deepEqual(route.points[0], position)
  assert.deepEqual(route.points.at(-1), landmarkRoute.points.at(-1))
  assert.ok(route.distance < landmarkRoute.distance)
  assert.ok(buildGuidance(route.points).total - route.distance < 0.6)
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
  const route = buildGuidance([[0, 0], [0, -15], [20, -15], [20, -29]])
  assert.equal(guidanceCue(route, locateOnRoute(route, [0, -7]), [0, -7]).turn.label, 'Turn right')
  const atSecondLeg = locateOnRoute(route, [10, -15], 14)
  const cue = guidanceCue(route, atSecondLeg, [10, -15])
  assert.equal(cue.remaining, 24)
  assert.equal(cue.turn.label, 'Turn left')
  assert.equal(guidanceCue(route, locateOnRoute(route, [20, -38], 46), [20, -38]).arrived, false)
  assert.equal(guidanceCue(route, locateOnRoute(route, [20, -28], 46), [20, -28]).arrived, true)
})

test('crossing paths retain progress on the current leg', () => {
  const route = buildGuidance([[0, 0], [0, -32], [26, -32], [26, -12], [-3, -12]])
  assert.equal(locateOnRoute(route, [0, -12], 8).station, 12)
  assert.ok(locateOnRoute(route, [0, -12], 100).station > 90)
})

test('turn cues name a nearby entrance and avoid distant or non-building landmarks', () => {
  const turn = { point: [0, 0], station: 135, label: 'Turn left' }
  const places = [
    { kind: 'garden', entrance: [0, 1], shortName: 'Campus Lawn' },
    { kind: 'academic', entrance: [15, 0], shortName: 'Block D' },
    { kind: 'academic', entrance: [25, 0], shortName: 'Block E' },
  ]
  assert.equal(turnInstruction(turn, 15, places), 'Turn left at Block D · 120 m')
  assert.equal(turnInstruction(turn, 133, places), 'Turn left at Block D')
  assert.equal(turnInstruction(turn, 15, [places[0], places[2]]), 'Turn left in 120 m')
})

test('route progress clips only the portion of each segment already walked', () => {
  assert.equal(walkedFraction(10, 12, 10), 0)
  assert.equal(walkedFraction(17, 12, 10), 0.5)
  assert.equal(walkedFraction(24, 12, 10), 1)
})
