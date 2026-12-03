import assert from 'node:assert/strict'
import test from 'node:test'
import { assignLamps, walkLightAt } from '../src/walk-atmosphere.js'
import { campusTime, clockLabel, isNightHour } from '../src/walk-clock.js'
import { ambienceMix, footstepSamples, footstepSurfaces } from '../src/walk-audio.js'
import { ambienceZones } from '../src/campus-walk-data.js'
import { nearestFigures } from '../src/walk-shadows.js'
import { qualityProfile } from '../src/walk-quality.js'
import { placeById } from '../src/places.js'

test('campus time is IST whatever the visitor\'s time zone', () => {
  const time = campusTime(new Date(Date.UTC(2026, 11, 2, 18, 40)))
  assert.equal(time.label, '00:10')
  assert.ok(Math.abs(time.hour - 10 / 60) < 1e-9)
  assert.equal(campusTime(new Date(Date.UTC(2026, 5, 1, 7, 0))).label, '12:30')
  assert.equal(clockLabel(13.5), '13:30')
  assert.equal(isNightHour(21), true)
  assert.equal(isNightHour(12), false)
})

test('the sky darkens toward its zenith and windows light up after dusk', () => {
  const noon = walkLightAt(13.5), night = walkLightAt(22), dawn = walkLightAt(5.9)
  assert.ok(noon.skyTop.b > noon.skyTop.r, 'midday zenith is blue')
  assert.ok(night.skyTop.getHSL({}).l < night.sky.getHSL({}).l, 'night zenith is darker than the horizon')
  assert.equal(noon.windows, 0)
  assert.equal(night.windows, 1)
  assert.ok(dawn.windows > 0 && dawn.windows < 1)
  assert.ok(walkLightAt(0).skyTop.equals(walkLightAt(24).skyTop))
})

test('lamp slots keep their fixture while it stays near and respect the tier budget', () => {
  const fixture = (id) => ({ source: { id }, style: { power: 100 }, score: .2 })
  const a = fixture('a'), b = fixture('b'), c = fixture('c')
  const slots = [0, 1, 2].map(() => ({ source: null, next: null, level: 0, power: 0 }))
  assignLamps(slots, [a, b], 3, 1)
  assert.deepEqual(slots.map(s => s.next?.id ?? null), ['a', 'b', null])
  // b stays, a leaves, c arrives: c takes a freed slot and b does not move.
  assignLamps(slots, [b, c], 3, 1)
  assert.equal(slots[1].next.id, 'b')
  assert.ok(slots.some(s => s.next?.id === 'c'))
  assignLamps(slots, [a, b, c], 1, 1)
  assert.equal(slots.filter(s => s.next).length, 1)
  assert.equal(qualityProfile('low', 2).lamps, 2)
  assert.equal(qualityProfile('high', 0).lamps, 5)
})

test('ambience follows the lawn, the roads, the canteen and indoor rooms', () => {
  const lawn = placeById.get('garden'), canteen = placeById.get('cafeteria')
  const onLawn = ambienceMix({ x: lawn.x, z: lawn.z }, null, canteen)
  assert.equal(onLawn.lawn, 1)
  const kursi = ambienceZones.roads.find(road => road.fade === 45)
  const [x, z] = kursi.points[Math.floor(kursi.points.length / 2)]
  const roadside = ambienceMix({ x, z }, null, canteen)
  assert.ok(roadside.avenue > .9 && roadside.lawn < onLawn.lawn)
  const indoors = ambienceMix({ x: lawn.x, z: lawn.z }, 'library', canteen)
  assert.deepEqual([indoors.interior, indoors.lawn, indoors.avenue], [1, 0, 0])
})

test('each surface has its own deterministic, normalised footsteps', () => {
  const rate = 22050
  const first = Object.fromEntries(footstepSurfaces.map(surface => [surface, footstepSamples(surface, 0, rate)]))
  for (const [surface, data] of Object.entries(first)) {
    assert.ok(data.every(Number.isFinite), surface)
    const peak = Math.max(...data.map(Math.abs))
    assert.ok(Math.abs(peak - .9) < 1e-6, `${surface} peaks at 0.9`)
  }
  assert.deepEqual(footstepSamples('grass', 2, rate), footstepSamples('grass', 2, rate))
  assert.notDeepEqual(footstepSamples('grass', 1, rate), footstepSamples('grass', 2, rate))
  assert.ok(first.grass.length > first.pavers.length, 'grass steps ring on longer than pavers')
})

test('contact shadows go to the nearest figures within range', () => {
  const figures = [{ x: 30, z: 0 }, { x: 2, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 1 }]
  assert.deepEqual(nearestFigures({ x: 0, z: 0 }, figures, 2).map(f => f.x), [0, 2])
  assert.equal(nearestFigures({ x: 0, z: 0 }, figures, 10).length, 3)
})
