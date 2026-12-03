import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene } from 'three'
import { createActors, createWalkAvatar } from '../src/actors.js'
import { places } from '../src/places.js'
import { createFrameMetrics } from '../src/walk-debug.js'
import { createWalkQuality, qualityProfile, renderPixelRatio } from '../src/walk-quality.js'
import { createWalkSpace, setWalkSolid } from '../src/walk-space.js'

const outline = [[-10, -10], [10, -10], [10, 10], [-10, 10]]

function finiteMatrices(group) {
  const matrix = new Matrix4()
  return group.children.every((mesh) => {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      if (!matrix.elements.every(Number.isFinite)) return false
    }
    return true
  })
}

test('walking and riding avatars always produce finite transforms', () => {
  const scene = new Scene()
  const avatar = createWalkAvatar(scene)
  const position = { x: 3, y: .24, z: -2, grounded: true, velocity: 0 }
  avatar.update(position, .7, { phase: 1.2, amount: .4 }, true, false)
  avatar.update(position, .7, { phase: 1.2, amount: .4 }, true, true)
  const walker = scene.getObjectByName('Walk avatar'), bike = scene.getObjectByName('Walk bike')
  assert.ok(finiteMatrices(walker), 'walker matrices are finite')
  assert.ok(finiteMatrices(bike), 'bike matrices are finite')
  avatar.dispose()
})

test('after the first frame only moving traffic is uploaded to the GPU', () => {
  const scene = new Scene()
  const actors = createActors(scene, { paths: [{ kind: 'drive', width: 5, points: [[0, 0], [0, 400]] }], places })
  actors.update(.1)
  const traffic = scene.getObjectByName('Traffic')
  for (const mesh of traffic.children) {
    const ranges = mesh.instanceMatrix.updateRanges
    assert.ok(ranges.length <= 1, 'at most one range per batch')
    if (ranges.length) assert.ok(ranges[0].count < mesh.count * 16, 'parked instances are not re-sent')
  }
  assert.ok(actors.drawnCount > 0)
  actors.dispose()
})

test('hidden meshes still collide; switching a layer off clears its collision', () => {
  const mesh = { visible: false, userData: {} }
  const wall = { x: 0, z: 0, c: 1, s: 0, hw: 4, hd: .2, base: -.19, top: 2.5, surface: false, mesh }
  const space = createWalkSpace(outline, [wall])
  assert.equal(space.clear(0, -.19, 0), false, 'render visibility does not change collision')
  setWalkSolid(mesh, false)
  assert.equal(space.clear(0, -.19, 0), true, 'a layer switched off is passable')
})

test('a rider keeps a wider berth than a walker but is never trapped after mounting', () => {
  const wall = { x: 0, z: 0, c: 1, s: 0, hw: 4, hd: .2, base: -.19, top: 2.5, surface: false }
  const space = createWalkSpace(outline, [wall])
  const walker = space.spawn([0, 1.2], 0), rider = space.spawn([0, 1.2], 0)
  for (let i = 0; i < 60; i++) {
    space.advance(walker, 0, -.03, 1 / 60, false, [], undefined, .28)
    space.advance(rider, 0, -.03, 1 / 60, false, [], undefined, .41)
  }
  assert.ok(Math.abs(walker.z - .48) < .01, `walker stops at its radius (${walker.z})`)
  assert.ok(Math.abs(rider.z - .61) < .01, `rider stops at its radius (${rider.z})`)
  // Mounting with the walking body against the wall: the rider can still leave.
  for (let i = 0; i < 20; i++) space.advance(walker, 0, .03, 1 / 60, false, [], undefined, .41)
  assert.ok(walker.z > .9, 'a rider overlapping the wall moves away')
})

test('quality profiles cap the drawing buffer and fixed modes hold their tier', () => {
  assert.equal(qualityProfile('auto', 1).name, 'standard')
  assert.equal(qualityProfile('high', 0).level, 2)
  const battery = qualityProfile('battery', 2)
  assert.equal(battery.fps, 30)
  assert.ok(battery.pixelBudget < qualityProfile('low', 2).pixelBudget)
  const ratio = renderPixelRatio(qualityProfile('high', 2), 2, 1920, 1080)
  assert.ok(ratio * ratio * 1920 * 1080 <= 3.2e6 + 1)
  assert.equal(renderPixelRatio(qualityProfile('low', 0), 3, 320, 240), 1)
  // The pixel budget wins on huge screens, down to a 0.25 floor.
  const battery4k = renderPixelRatio(qualityProfile('battery', 0), 1.5, 3840, 2160)
  assert.ok(battery4k ** 2 * 3840 * 2160 <= qualityProfile('battery', 0).pixelBudget + 1, 'Battery keeps to its budget at 4K')
  assert.equal(renderPixelRatio(qualityProfile('low', 0), 2, 8000, 5000), .25)
})

test('a dropped tier waits out its cooldown and long gaps restart sampling', () => {
  const quality = createWalkQuality({ initialLevel: 2, windowMs: 1000, cooldownMs: 5000 })
  let t = 0
  while (!quality.sample(t += 40, 60)) assert.ok(t < 5000)
  assert.equal(quality.level, 1)
  const dropAt = t
  while (t < dropAt + 4900) assert.equal(quality.sample(t += 40, 60), false)
  // A 400 ms gap restarts the window instead of counting as one slow frame.
  quality.reset()
  assert.equal(quality.sample(t += 400, 60), false)
  assert.equal(quality.level, 1)
})

test('a device crawling at a few frames a second is still stepped down', () => {
  const quality = createWalkQuality({ initialLevel: 2 })
  let t = 0, dropped = false
  for (let i = 0; i < 40 && !dropped; i++) dropped = quality.sample(t += 300, 30)
  assert.equal(dropped, true)
  assert.equal(quality.level, 1)
})

test('frame metrics summarise intervals, CPU time and draw work', () => {
  const metrics = createFrameMetrics(4)
  for (const interval of [16, 17, 16, 50, 16]) metrics.record({ interval, update: 1, submit: 2, calls: 120, triangles: 3e5, actors: 40, shadow: interval === 50 })
  const summary = metrics.summary()
  assert.equal(summary.frames, 4)
  assert.equal(summary.intervalP95, 50)
  assert.equal(summary.drawCalls, 120)
  assert.equal(summary.shadowPasses, 1)
  assert.equal(summary.fps, 40.4)
})
