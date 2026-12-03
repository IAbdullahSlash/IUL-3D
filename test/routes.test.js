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
      // Routes leave by an entrance that allows leaving and end at one that allows arriving.
      const at = (point, entrances) => entrances.some(e => Math.hypot(point[0]-e.point[0], point[1]-e.point[1]) < 0.01)
      assert.ok(at(route.points[0], origin.entrances.filter(e => e.depart)), pair + ' start')
      assert.ok(at(route.points.at(-1), destination.entrances.filter(e => e.arrive)), pair + ' end')
      const distance = route.points.slice(1).reduce((total, p, i) => {
        return total + Math.hypot(p[0]-route.points[i][0], p[1]-route.points[i][1])
      }, 0)
      assert.ok(Math.abs(route.distance - distance) < 1, pair)
      assert.ok(route.steps.length > 0, pair)
    }
  }
})
