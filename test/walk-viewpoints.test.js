import assert from 'node:assert/strict'
import test from 'node:test'
import { createWalkRecording, decodeWalkView, encodeWalkView, getViewpoints, replayBearing, replayPoint, saveViewpoints } from '../src/walk-viewpoints.js'
import { createWalkSpace } from '../src/walk-space.js'

const view = { x: -124.42634121, y: 1.52, z: .00000002, heading: -1.4672715, pitch: .3142, zoom: 3.21 }

test('sharing round-trips the exact position, height and camera without rounding', () => {
  const parameters = new URLSearchParams({ walk: encodeWalkView(view) })
  assert.deepEqual(decodeWalkView(new URLSearchParams(parameters.toString()).get('walk')), view)
  for (const invalid of ['', '1,2,3,4,5', '0,-100,0,0,0,1', '0,0,0,0,0,Infinity', '0,0,0,0,0,0x1'])
    assert.equal(decodeWalkView(invalid), null)
})

test('viewpoints persist independently of place bookmarks and skip corrupt records', () => {
  const store = new Map()
  const storage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) }
  const viewpoints = [{ name: 'OPD entrance', view }, { name: '<script>', view: {} }]
  assert.equal(saveViewpoints(storage, viewpoints), true)
  assert.deepEqual(getViewpoints(storage), [viewpoints[0]])
  assert.deepEqual(getViewpoints({ getItem() { throw Error() } }), [])
})

test('a replay samples actual traveled distance and preserves its endpoints', () => {
  const recording = createWalkRecording()
  recording.start(view)
  recording.append({ ...view, x: view.x + .1 })
  recording.append({ ...view, x: view.x + 2 })
  recording.append({ ...view, x: view.x + 2, z: view.z + 2 })
  assert.equal(recording.stop(), true)
  assert.equal(recording.latest.frames.length, 3)
  assert.equal(recording.latest.distance, 4)
  assert.equal(replayPoint(recording.latest, 1).x, view.x + 1)
  assert.equal(replayPoint(recording.latest, 4).z, view.z + 2)
})

test('a replay includes the last short step and still faces forward at the finish', () => {
  const recording = createWalkRecording()
  recording.start(view)
  recording.append({ ...view, z: view.z - 2.5 })
  assert.equal(recording.stop({ ...view, z: view.z - 2.6 }), true)
  const route = recording.latest
  const end = replayPoint(route, route.distance)
  assert.equal(end.z, view.z - 2.6)
  assert.equal(replayBearing(route, route.distance, Math.PI), 0)
})

test('collision diagnostics report the blocking solid and restoration validates exact positions', () => {
  const box = { c: 1, s: 0, base: -.19, top: 2, x: 0, z: 0, hw: .4, hd: .4 }
  const space = createWalkSpace([[-3, -3], [3, -3], [3, 3], [-3, 3]], [box])
  assert.equal(space.restore({ x: 0, y: .3, z: 0 }), null)
  const position = space.restore({ x: -.8, y: -.19, z: 0 })
  assert.ok(position?.grounded)
  let collision
  space.advance(position, .3, 0, 1 / 60, false, [], solid => { collision = solid })
  assert.equal(collision, box)
  assert.ok(space.debugNearby(position).includes(box))
})
