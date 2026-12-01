import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three'
import { gate } from '../src/architecture.js'
import { terrace } from '../src/block-b-layout.js'
import { createWalkSpace, footRadius, walkDelta, walkSpaceFromScene } from '../src/walk-space.js'

const bounds = [[-20, -20], [20, -20], [20, 20], [-20, 20]]
const flat = { c: 1, s: 0, base: -0.19, surface: true }

function move(space, position, dx, dz, frames = 60) {
  for (let i = 0; i < frames; i++) space.advance(position, dx, dz, 1 / 60, false)
}

test('walking climbs shallow steps and stops at a wall', () => {
  const space = createWalkSpace(bounds, [
    { ...flat, x: 0.7, z: 0, hw: 0.7, hd: 2, top: 0 },
    { ...flat, x: 1.55, z: 0, hw: 0.7, hd: 2, top: 0.21 },
    { ...flat, x: 2.75, z: 0, hw: 0.8, hd: 2, top: 0.42 },
    { ...flat, x: 3.75, z: 0, hw: 0.22, hd: 4, top: 4 },
  ])
  const position = space.spawn([-0.6, 0])
  move(space, position, 0.07, 0, 50)
  assert.equal(position.y, 0.42)
  assert.ok(position.x > 2.5)
  move(space, position, 0.07, 0)
  assert.ok(position.x <= 3.53 - footRadius)
  assert.equal(position.grounded, true)
})

test('walking slides along obstacles and stays inside the modeled campus', () => {
  const space = createWalkSpace(bounds, [], [[[1, -4], [2, -4], [2, 4], [1, 4]]])
  assert.equal(space.spawn([1.5, 0], 0), null)
  const position = space.spawn([0, 0])
  move(space, position, 0.05, 0.04)
  assert.ok(position.x < 1 - footRadius + 0.001)
  assert.ok(position.z > 2)
  move(space, position, -0.15, 0, 150)
  assert.ok(position.x >= -20 + footRadius && position.x < -19)
})

test('the detailed Gate 3 leaves leave the path through the gate clear', () => {
  const boxes = []
  gate({
    layer() {}, owner() {}, cylinder() {}, part() {},
    box(x, y, z, w, h, d, color, yaw = 0) {
      boxes.push({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hw: w / 2, hd: d / 2,
        base: y - h / 2, top: y + h / 2, surface: w >= 0.24 && d >= 0.24 })
    },
  }, { id: 'gate-3', x: 0, z: 0 })
  const space = createWalkSpace(bounds, boxes)
  const position = space.spawn([0, -5.5], 0)
  move(space, position, 0, 0.075, 150)
  assert.ok(position.z > 5)
})

test('sliding against a rotated wall preserves only the motion along it', () => {
  const c = Math.SQRT1_2, s = Math.SQRT1_2
  const space = createWalkSpace(bounds, [{ ...flat, x: 0, z: 0, c, s, hw: 0.2, hd: 5, top: 3 }])
  const position = space.spawn([-c, s])
  move(space, position, c * 0.065 + s * 0.025, -s * 0.065 + c * 0.025, 90)
  const across = c * position.x - s * position.z
  const along = s * position.x + c * position.z
  assert.ok(across <= -0.2 - footRadius && across > -0.49)
  assert.ok(Math.abs(along - 2.25) < 0.001)

  const headOn = space.spawn([-c, s])
  move(space, headOn, c * 0.07, -s * 0.07)
  assert.ok(Math.abs(s * headOn.x + c * headOn.z) < 0.001)
})

test('a glancing step can continue around a round post without another steering input', () => {
  const space = createWalkSpace(bounds, [
    { ...flat, x: 0, z: 0, hw: 0.35, hd: 0.35, top: 2, circular: true, surface: false },
  ])
  const position = space.spawn([-2, 0.23])
  for (let i = 0; i < 80; i++) {
    move(space, position, 0.0625, 0, 1)
    assert.ok(Math.hypot(position.x, position.z) >= 0.35 + footRadius)
  }
  assert.ok(position.x > 2)
  assert.ok(position.z > 0.6)
})

test('a hop returns to the surface and can clear a shallow curb', () => {
  const space = createWalkSpace(bounds, [
    { ...flat, x: 0, z: 0, hw: 1, hd: 0.7, top: 0.07 },
  ])
  const position = space.spawn([0, 1.45])
  for (let i = 0; i < 12; i++) space.advance(position, 0, -0.046, 1 / 60, i === 0)
  assert.equal(position.grounded, false)
  assert.ok(position.y > 0.23)
  move(space, position, 0, -0.05)
  assert.ok(position.z < -1.5)
  assert.equal(position.y, -0.19)
  assert.equal(position.grounded, true)
})

test('hitting a ceiling during a hop reports the obstruction and lands cleanly', () => {
  const ceiling = { ...flat, x: 0, z: 0, hw: 1, hd: 1, base: 1.7, top: 1.9 }
  const space = createWalkSpace(bounds, [ceiling])
  const position = space.spawn([0, 0], 0)
  const contacts = []
  for (let i = 0; i < 50; i++)
    space.advance(position, 0, 0, 1 / 60, i === 0, [], hit => contacts.push(hit))
  assert.deepEqual(contacts, [ceiling])
  assert.equal(position.grounded, true)
  assert.equal(position.y, -.19)
})

test('diagonal movement keeps the same speed and follows the camera bearing', () => {
  const [x, z] = walkDelta(Math.PI / 2, 1, 1, 3)
  assert.ok(x > 2 && z > 2)
  assert.ok(Math.abs(Math.hypot(x, z) - 3) < 1e-10)
  assert.deepEqual(walkDelta(0, 1, 0, 3), [0, -3])
})

test('the forecourt paving seams leave the entrance approach walkable', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2)
  mesh.userData = { layer: 'buildings', shape: 'box' }
  mesh.setMatrixAt(0, new Matrix4().makeScale(5, 0.22, 4).setPosition(0, 0.1, 0))
  mesh.setMatrixAt(1, new Matrix4().makeScale(0.05, 0.017, 4).setPosition(0, 0.211, 0))
  const space = walkSpaceFromScene(bounds, [mesh], [], { x: 100, z: 100, rotation: 0 })
  const position = space.spawn([-1.5, 0])
  move(space, position, 0.05, 0)
  assert.ok(position.x > 1.4)
})

test('the edge of a paving slab supports a walker across their collision radius', () => {
  const space = createWalkSpace(bounds, [{ ...flat, x: 0, z: 0, hw: 1, hd: 1, top: 0.21 }])
  const position = space.spawn([1.2, 0], 0)
  assert.equal(position?.y, 0.21)
  move(space, position, 0.025, 0)
  assert.equal(position.y, -0.19)
  assert.equal(position.grounded, true)
})

test('a walker can land on a narrow ledge after hopping over its edge', () => {
  const space = createWalkSpace(bounds, [{ ...flat, x: 0, z: 0, hw: 0.03, hd: 2, top: 0.18, surface: false }])
  const position = space.spawn([-0.6, 0])
  space.advance(position, 0, 0, 1 / 60, true)
  move(space, position, 0, 0, 8)
  move(space, position, 0.05, 0, 12)
  move(space, position, 0, 0)
  assert.ok(Math.abs(position.x) < 0.01)
  assert.equal(position.y, 0.18)
  assert.equal(position.grounded, true)
})

test('upright posts use a circular footprint and walls still collide above the ground floor', () => {
  const post = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 1)
  post.userData = { layer: 'furniture', shape: 'cylinder' }
  post.setMatrixAt(0, new Matrix4().makeScale(1, 2, 1).setPosition(0, 1, 0))
  const wall = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 1)
  wall.userData = { layer: 'buildings', shape: 'box' }
  wall.setMatrixAt(0, new Matrix4().makeScale(2, 3, 2).setPosition(0, 9.5, 0))
  const space = walkSpaceFromScene(bounds, [post, wall], [], { x: 100, z: 100, rotation: 0 })
  assert.ok(space.spawn([0.6, 0.6], 0))
  assert.equal(space.spawn([0.4, 0.4], 0), null)
  assert.equal(space.clear(0, 8, 0), false)
})

test('Block B terrace stops collisions at the height of the modeled deck', () => {
  const space = walkSpaceFromScene(bounds, [], [], { x: 0, z: 0, rotation: 0 })
  const z = terrace.z - terrace.rz * 0.48
  assert.equal(space.clear(terrace.x, 4, z), false)
  assert.equal(space.clear(terrace.x, terrace.deck + 0.03, z), true)
})
