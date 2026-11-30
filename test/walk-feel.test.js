import assert from 'node:assert/strict'
import test from 'node:test'
import { getRoute, getRouteFromPoint, placeById } from '../src/places.js'
import { createWalkSpace } from '../src/walk-space.js'
import { easeWalkHeight, walkBob } from '../src/walk-motion.js'
import { actorFootprint, overlapsWalker, steerPastWalker } from '../src/walk-traffic.js'

const outline = [[-10, -10], [10, -10], [10, 10], [-10, 10]]

test('stairs ease over about 300 ms while falling and reduced-motion heights stay exact', () => {
  assert.ok(easeWalkHeight(0, .2, .016, true, false) < .05)
  const height = easeWalkHeight(0, .2, .3, true, false)
  assert.ok(height > .189 && height < .2)
  assert.equal(easeWalkHeight(.2, .1, .016, false, false), .1)
  assert.equal(easeWalkHeight(0, .2, .016, true, true), .2)
  assert.equal(Math.abs(walkBob(2, 0)), 0)
  assert.ok(Math.abs(walkBob(1, 1)) <= .025)
})

test('students sidestep and bikes yield when both ways around a walker are blocked', () => {
  const walker = { x: 0, z: 1.5, radius: .28 }
  const student = { x: 0, z: .8, yaw: 0, radius: .3, halfLength: 0 }
  const previous = { x: 0, z: .55, yaw: 0 }
  assert.ok(steerPastWalker(student, previous, walker, .12, () => true))
  assert.ok(Math.abs(student.x) > .2)
  assert.equal(overlapsWalker(actorFootprint(student), walker), false)
  const bike = { x: 0, z: .6, yaw: 0, radius: .29, halfLength: .75 }
  assert.equal(steerPastWalker(bike, { ...previous, z: 0 }, walker, .12, () => false), false)
  assert.equal(bike.z, 0)
})

test('an oncoming bike blocks the player while a diagonal approach slides around', () => {
  const space = createWalkSpace(outline, [])
  const bike = {
    ...actorFootprint({ x: 0, z: 0, yaw: Math.PI / 2, radius: .29, halfLength: .75 }),
    base: -.19, top: 1.7,
  }
  const player = space.spawn([0, 2], 0)
  for (let i = 0; i < 55; i++) space.advance(player, 0, -.045, 1 / 60, false, [bike])
  assert.ok(player.z >= .55)
  for (let i = 0; i < 60; i++) space.advance(player, -.05, -.045, 1 / 60, false, [bike])
  assert.ok(player.x < -2 && player.z < -.4)
})

test('stairs-free traversal accepts small threshold changes and rejects stairs in both directions', () => {
  const flat = { c: 1, s: 0, base: -.19, surface: true, x: 0, z: 0, hw: 4, hd: 3 }
  const space = createWalkSpace(outline, [
    { ...flat, top: -.13 },
    { ...flat, x: 2, hw: .75, top: .1 },
  ])
  assert.equal(space.isStepFree([-4.8, 0], [0, 0]), true)
  assert.equal(space.isStepFree([0, 0], [2, 0]), false)
  assert.equal(space.isStepFree([2, 0], [0, 0]), false)
})

test('stairs-free routing rejects known stair entrances and honors geometry on graph edges', () => {
  const allowed = { stairsFree: true, stepFreeEdge: () => true }
  assert.ok(getRoute('gate', 'library'))
  assert.equal(getRoute('gate', 'library', allowed), null)
  const canteen = placeById.get('cafeteria').entrance
  const blocksEntrance = point => Math.hypot(point[0] - canteen[0], point[1] - canteen[1]) < .002
  const blocked = { ...allowed, stepFreeEdge: (a, b) => ![a, b].some(blocksEntrance) }
  assert.ok(getRoute('gate', 'cafeteria', allowed))
  assert.equal(getRoute('gate', 'cafeteria', blocked), null)
  const from = [-167, 8]
  assert.ok(getRouteFromPoint(from, 'cafeteria', () => true, 72, allowed))
  assert.equal(getRouteFromPoint(from, 'library', () => true, 72, allowed), null)
})

test('a wall and bench forming a tight corner do not trap a walker', () => {
  const solid = { c: 1, s: 0, base: -.19, top: 2, surface: false }
  const space = createWalkSpace(outline, [
    { ...solid, x: 1, z: 1, hw: .13, hd: 3 },
    { ...solid, x: -1, z: 1.5, hw: 2, hd: .26 },
  ])
  const player = space.spawn([0, 0], 0)
  for (let i = 0; i < 60; i++) space.advance(player, .046, .045, 1 / 60, false)
  assert.ok(player.x < .6 && player.z < 1)
  for (let i = 0; i < 60; i++) space.advance(player, -.047, .02, 1 / 60, false)
  assert.ok(player.x < -2)
})
