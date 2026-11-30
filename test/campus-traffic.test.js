import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene } from 'three'
import { createActors } from '../src/actors.js'
import { places } from '../src/places.js'

test('only motorcycles travel and park inside the campus', () => {
  const scene = new Scene()
  const actors = createActors(scene, {
    paths: [
      { kind: 'external', width: 12, points: [[-1000, 0], [-1000, 180]] },
      { kind: 'drive', width: 5, points: [[0, 0], [0, 180]] },
    ],
    places,
  })
  const traffic = scene.getObjectByName('Traffic')
  const wheels = traffic.children.find(mesh => mesh.geometry.type === 'CylinderGeometry')
  const matrix = new Matrix4()
  let publicRoadWheels = 0, campusWheels = 0
  for (let i = 0; i < wheels.count; i++) {
    wheels.getMatrixAt(i, matrix)
    const [x, , z] = matrix.elements.slice(12, 15)
    if (x < -900) {
      publicRoadWheels++
      continue
    }
    campusWheels++
    // At these locations all wheels must be motorcycle tires or rims.
    const length = Math.hypot(...matrix.elements.slice(0, 3))
    assert.ok(length < 0.17, `car-sized wheel at ${x}, ${z}`)
  }
  assert.ok(publicRoadWheels > 0)
  assert.ok(campusWheels > 40, 'both the Block D parking row and moving bikes are present')
  actors.dispose()
})
