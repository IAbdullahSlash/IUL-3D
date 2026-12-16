// Exercise the path follower in both directions over the entire campus.
// Traffic and moving guides have a separate seeded matrix in check-guides.
import assert from 'node:assert/strict'
import { getRoute, places } from '../src/places.js'
import { createWalkingView } from '../src/walking.js'
import { campusWalkSpace } from './campus-walk-space.mjs'

globalThis.window = new EventTarget()
globalThis.document = new EventTarget()
// All ordered pairs within this set have a stairs-free path in the model.
// Check the IDs, since a count alone would hide one lost and one new trip.
const stepFreePlaces = new Set([
  'gate', 'gate-2', 'gate-3', 'medical', 'ground', 'garden', 'cafeteria', 'food-le-cafe',
  'gym', 'laundry', 'opd', 'boys-hostel-south', 'boys-hostel-north', 'boys-hall-4',
])
const walker = createWalkingView({
  host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
  createSpace: campusWalkSpace, createAvatar: () => ({ update() {}, dispose() {} }),
  onChange() {}, invalidate() {}, onAutoStatus: text => assert.fail(text),
})

function walk({ points, distance }, stairsFree) {
  assert.ok(walker.start(points[0], 0, 0), 'Cannot stand at the departure point')
  if (stairsFree) {
    for (let i = 1; i < points.length; i++) {
      assert.ok(walker.stepFreeEdge(points[i - 1], points[i]), 'Steps on leg ' + i)
    }
  }
  let arrivals = 0
  assert.ok(walker.followPath(points, { arrivalRadius: .6, onArrive: () => arrivals++ }))
  for (let time = 0; time < distance / 1.5 + 20 && walker.autoWalking; time += .1) walker.update(.1, [])
  assert.equal(arrivals, 1, 'Expected one arrival')
  const [x, z] = points.at(-1)
  assert.ok(Math.hypot(walker.pose.x - x, walker.pose.z - z) <= .36, 'Missed the entrance')
}

try {
  const errors = []
  const ids = new Set(places.map(p => p.id))
  assert.ok(ids.size >= 30, 'Review the route matrix after removing a place')
  for (const id of stepFreePlaces) assert.ok(ids.has(id), 'Missing stairs-free stop ' + id)
  for (const stairsFree of [false, true]) {
    const mode = stairsFree ? 'Stairs-free' : 'Standard'
    const options = { stairsFree, stepFreeEdge: walker.stepFreeEdge }
    let passed = 0, unavailable = 0
    for (const from of places) for (const to of places) {
      if (from.id === to.id) continue
      const route = getRoute(from.id, to.id, options)
      if (stairsFree && !route && !(stepFreePlaces.has(from.id) && stepFreePlaces.has(to.id))) {
        unavailable++
        continue
      }
      try {
        assert.ok(route, 'Missing route')
        walk(route, stairsFree)
        passed++
      } catch (error) {
        const p = walker.pose
        const where = p ? ' at ' + p.x.toFixed(2) + ', ' + p.z.toFixed(2) : ''
        errors.push(mode + ' ' + from.id + ' → ' + to.id + where + ' — ' + error.message)
        walker.stop()
      }
    }
    console.log(mode, passed, 'arrivals,', unavailable, 'unavailable')
  }
  assert.equal(errors.length, 0, errors.slice(0, 15).join('\n'))
} finally {
  walker.dispose()
}
