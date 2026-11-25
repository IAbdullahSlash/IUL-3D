import test from 'node:test'
import assert from 'node:assert/strict'
import { places, getRoute } from '../src/places.js'

test('every pair of campus destinations has a continuous route between its entrances', () => {
  assert.equal(new Set(places.map(p => p.id)).size, places.length)
  for (const origin of places) {
    for (const destination of places) {
      const pair = origin.id + ' to ' + destination.id
      const route = getRoute(origin.id, destination.id)
      assert.ok(route, pair)
      for (const [actual, expected] of [[route.points[0], origin.entrance], [route.points.at(-1), destination.entrance]]) {
        assert.ok(Math.hypot(actual[0]-expected[0], actual[1]-expected[1]) < 0.01, pair)
      }
      const distance = route.points.slice(1).reduce((total, p, i) => {
        return total + Math.hypot(p[0]-route.points[i][0], p[1]-route.points[i][1])
      }, 0)
      assert.ok(Math.abs(route.distance - distance) < 1, pair)
      assert.ok(route.steps.length > 0, pair)
    }
  }
})
