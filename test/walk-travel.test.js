import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D } from 'three'
import { landmarkBuilding } from '../src/landmark-buildings.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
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

test('the modeled library entrance and corridor connect to the reading court', () => {
  const byShape = new Map()
  const transform = new Object3D()
  landmarkBuilding({
    owner() {}, walkCover() {},
    part(shape, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0) {
      if (w <= 0 || h <= 0 || d <= 0) return
      if (!byShape.has(shape)) byShape.set(shape, [])
      transform.position.set(x, y, z)
      transform.rotation.set(pitch, yaw, roll, 'YXZ')
      transform.scale.set(w, h, d)
      transform.updateMatrix()
      byShape.get(shape).push(transform.matrix.clone())
    },
  }, { id: 'library', x: 0, z: 0 })
  const meshes = [...byShape].map(([shape, matrices]) => ({
    userData: { layer: 'buildings', shape },
    count: matrices.length,
    getMatrixAt(index, out) { out.copy(matrices[index]) },
  }))
  const bounds = [[-55, -55], [55, -55], [55, 55], [-55, 55]]
  const space = walkSpaceFromScene(bounds, meshes, [], { x: 1000, z: 1000, rotation: 0 })
  const walker = space.spawn([20.6, 30], 0)
  assert.ok(walker)
  for (const [x, z] of [[20.6, 22], [20.6, 3], [9.5, 3]]) {
    for (let frame = 0; frame < 480; frame++) {
      const dx = x - walker.x, dz = z - walker.z, remaining = Math.hypot(dx, dz)
      if (remaining < .03) break
      const fraction = Math.min(1, .048 / remaining)
      space.advance(walker, dx * fraction, dz * fraction, 1 / 60, false)
    }
    assert.ok(Math.hypot(x - walker.x, z - walker.z) < .12, `Passage blocked before ${x}, ${z}`)
  }
})
