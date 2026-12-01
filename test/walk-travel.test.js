import assert from 'node:assert/strict'
import test from 'node:test'
import { placeById } from '../src/places.js'
import { walkingSpeed, walkInteriorAt } from '../src/walk-travel.js'

function pose(id, x, z, y = .25) {
  const place = placeById.get(id)
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation)
  return { x: place.x + c * x + s * z, y, z: place.z - s * x + c * z }
}

test('interior framing starts inside the doors and selects the relevant cutaway', () => {
  assert.equal(walkInteriorAt(pose('library', 20.6, 28)), null)
  assert.equal(walkInteriorAt(pose('library', 20.6, 24)), 'library')
  assert.equal(walkInteriorAt(pose('library', -4.6, 13, 1)), 'auditorium')
  assert.equal(walkInteriorAt(pose('library', -4.6, 13, 12)), 'library')
  assert.equal(walkInteriorAt(pose('opd', -7.6, -20)), null)
  assert.equal(walkInteriorAt(pose('opd', -7.6, -16)), 'opd-lobby')
  assert.equal(walkInteriorAt(pose('opd', 0, -8)), 'opd-atrium')
})

test('a sustained jog builds speed gradually and cycling caps at 10 m/s', () => {
  assert.equal(walkingSpeed(1, 0, false), 2.75)
  assert.ok(walkingSpeed(1, .5, false) > walkingSpeed(1, .1, false))
  assert.equal(walkingSpeed(1, 8, false), 4.7)
  assert.equal(walkingSpeed(.75, 0, false), 2.75 * .75)
  assert.equal(walkingSpeed(1.2, 1, true), 10)
})
