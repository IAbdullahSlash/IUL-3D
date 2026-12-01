import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene } from 'three'
import { createActors } from '../src/actors.js'
import { places } from '../src/places.js'
import { hospitalParking } from '../src/clinical-layouts.js'
import { busBay } from '../src/campus-amenities.js'

function wheelMatrices(traffic) {
  const wheels = traffic.children.find(mesh => mesh.geometry.type === 'CylinderGeometry')
  return Array.from({ length: wheels.count }, (_, i) => {
    const matrix = new Matrix4()
    wheels.getMatrixAt(i, matrix)
    return matrix.elements.slice()
  })
}

test('only motorcycles move inside the campus; parked cars stay', () => {
  const scene = new Scene()
  const actors = createActors(scene, {
    paths: [
      { kind: 'external', width: 12, points: [[-1000, 0], [-1000, 180]] },
      { kind: 'drive', width: 5, points: [[0, 0], [0, 180]] },
    ],
    places,
  })
  const traffic = scene.getObjectByName('Traffic')
  const before = wheelMatrices(traffic)
  actors.update(0.1)
  const after = wheelMatrices(traffic)
  let publicRoadWheels = 0, movingCampusWheels = 0, parkedCarWheels = 0
  after.forEach((m, i) => {
    const [x, , z] = m.slice(12, 15)
    const moved = Math.hypot(x - before[i][12], z - before[i][14]) > 1e-4
    const radius = Math.hypot(...m.slice(0, 3))
    if (x < -900) { publicRoadWheels++; return }
    if (moved) {
      movingCampusWheels++
      assert.ok(radius < 0.17, `moving car-sized wheel at ${x}, ${z}`)
    } else if (radius >= 0.17) parkedCarWheels++
  })
  assert.ok(publicRoadWheels > 0)
  assert.ok(movingCampusWheels > 0, 'moving bikes are present')
  assert.ok(parkedCarWheels > 0, 'parked cars are present')
  actors.dispose()
})

test('parked cars block the walker in walk mode', () => {
  const scene = new Scene()
  const actors = createActors(scene, { paths: [], places })
  const hospital = places.find(place => place.id === 'hospital')
  const c = Math.cos(hospital.rotation), s = Math.sin(hospital.rotation)
  const { x, z } = hospitalParking[0]
  const pose = { x: hospital.x + c * x + s * z, y: 0.24, z: hospital.z - s * x + c * z }
  const car = actors.obstaclesNear(pose).find(shape => shape.radius >= 0.9)
  assert.ok(car, 'a car-sized footprint is near the hospital forecourt bay')
  actors.dispose()
})

test('university buses wait beside Gate 3 and block the walker', () => {
  const scene = new Scene()
  const actors = createActors(scene, { paths: [], places })
  for (const { position: [x, z] } of busBay.slots) {
    const bus = actors.obstaclesNear({ x, y: 0.24, z }).find((shape) => shape.radius > 1.2)
    assert.ok(bus, `a bus footprint stands at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
  actors.dispose()
})
