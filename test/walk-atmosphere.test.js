import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultWalkHour, walkLightAt } from '../src/walk-atmosphere.js'
import { walkCrowdLevel, walkSurface } from '../src/walk-audio.js'

test('fixture lights fade in at dusk and sunlight and haze follow the time of day', () => {
  const day = walkLightAt(defaultWalkHour), dusk = walkLightAt(18.25), night = walkLightAt(22)
  assert.equal(day.lamps, 0)
  assert.ok(dusk.lamps > 0 && dusk.lamps < 1)
  assert.equal(night.lamps, 1)
  assert.ok(day.sunlight > dusk.sunlight && dusk.sunlight > night.sunlight)
  assert.ok(day.fogDensity < night.fogDensity)
  assert.ok(walkLightAt(0).sky.equals(walkLightAt(24).sky))
  assert.deepEqual(walkLightAt(NaN), day)
})

test('canteen crowd fades with distance from a rotated building', () => {
  const canteen = { x: 0, z: 0, w: 20, d: 40, rotation: Math.PI / 2 }
  assert.equal(walkCrowdLevel({ x: 15, z: 0 }, canteen), 1)
  assert.ok(walkCrowdLevel({ x: 30, z: 0 }, canteen) > walkCrowdLevel({ x: 50, z: 0 }, canteen))
  assert.equal(walkCrowdLevel({ x: 65, z: 0 }, canteen), 0)
})

test('footsteps distinguish hard paving, the lawn, and stair treads', () => {
  const paths = [{ points: [[0, 0], [10, 0]], width: 2 }]
  assert.equal(walkSurface({ x: 5, y: .2, z: .65 }, .2, null, paths), 'paving')
  assert.equal(walkSurface({ x: 5, y: .2, z: 4 }, .2, null, paths), 'soft')
  assert.equal(walkSurface({ x: 5, y: .4, z: .65 }, .2, 'library', paths), 'step')
  assert.equal(walkSurface({ x: 5, y: .2, z: .65 }, .2, 'auditorium', paths), 'soft')
})
