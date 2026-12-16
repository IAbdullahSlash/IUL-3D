import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { createActors } from '../src/actors.js'
import { placeById, places } from '../src/places.js'
import { createBikeNotice, createWalkAudio } from '../src/walk-audio.js'
import { bikePace } from '../src/walk-traffic.js'

const walker = { x: 0, y: .24, z: 0, heading: 0, radius: .28 }
test('a braking rider signals once, only when yielding to the visitor', () => {
  const bike = { x: 0, z: -3, yaw: 0, radius: .33, halfLength: .75 }
  const pace = (x, others) => bikePace(bike, { ...walker, x }, { x: 0, z: 0 }, .1, others)
  assert.ok(pace(5, [walker]) < 1)
  assert.equal(bike.brakingForVisitor, false)
  pace(0)
  assert.equal(bike.brakingForVisitor, true)
  bike.z = -4.1
  pace(0)
  assert.equal(bike.brakingForVisitor, true)
  pace(5)
  assert.equal(bike.brakingForVisitor, false)
})

test('a campus drive produces one crossing notice while the player blocks the lane', t => {
  const paths = [{ name: 'Test drive', kind: 'drive', width: 6, points: [[0, 0], [0, 150]] }]
  const actors = createActors(new Scene(), { paths, places })
  t.after(() => actors.dispose())
  const events = []
  for (let i = 0; i < 60; i++) {
    const event = actors.update(.1, { ...walker, x: 1.29, z: 85 }, () => true)
    if (event) events.push(event)
  }
  assert.equal(events.length, 1)
  assert.equal(events[0].y, .24)
  assert.ok(events[0].z < 85)
})

test('crossing captions respect direction, occlusion, menus, height and cooldown', () => {
  const notice = createBikeNotice()
  const bike = { x: 3, z: 0, y: .24 }
  const lines = []
  const caption = text => lines.push(text)
  const clear = () => true
  assert.equal(notice(bike, walker, 0, () => false, caption), false)
  assert.equal(notice({ ...bike, y: 4 }, walker, 0, clear, caption), false)
  assert.equal(notice(bike, walker, 0, clear, () => false), false)
  assert.equal(notice(bike, walker, 0, clear, caption), true)
  assert.equal(notice(bike, walker, 7000, clear, caption), false)
  assert.equal(notice(bike, { ...walker, heading: Math.PI }, 9000, clear, caption), true)
  assert.deepEqual(lines, ['Bike on your right slowing down.', 'Bike on your left slowing down.'])
})

test('a bell never starts the audio context by itself', () => {
  const sound = createWalkAudio([], placeById.get('cafeteria'))
  sound.bikeBell()
  sound.silence()
  sound.dispose()
})
