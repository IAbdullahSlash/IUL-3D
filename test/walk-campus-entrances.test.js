import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { siteOutline } from '../src/campus-site.js'
import { assembleCampus } from '../src/campus-model.js'
import { boysHostelNorth, boysHostelSouth } from '../src/hostel-layouts.js'
import { modelParts } from '../src/model-kit.js'
import { getRoute, places, placeById } from '../src/places.js'
import { walkSpaceFromScene } from '../src/walk-space.js'

const scene = new Scene()
const parts = modelParts()
const grounds = assembleCampus(parts, scene)
const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape }, count: instances.length,
  getMatrixAt(index, out) { out.copy(instances[index][0]) },
}))
const space = walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()

function follow(points, position = space.spawn(points[0], 0)) {
  assert.ok(position, `Cannot start walking at ${points[0].join(', ')}`)
  for (const [x, z] of points.slice(1)) {
    const frames = Math.ceil(Math.hypot(position.x - x, position.z - z) / .065) + 70
    for (let frame = 0; frame < frames; frame++) {
      const dx = x - position.x, dz = z - position.z, remaining = Math.hypot(dx, dz)
      if (remaining < .03) break
      const scale = Math.min(1, .065 / remaining)
      space.advance(position, dx * scale, dz * scale, 1 / 60, false)
    }
    assert.ok(Math.hypot(position.x - x, position.z - z) <= .12,
      `Path to ${x}, ${z} stopped at ${position.x.toFixed(2)}, ${position.z.toFixed(2)}`)
  }
  return position
}

function localPoints(id, points) {
  const {x, z, rotation} = placeById.get(id)
  const c = Math.cos(rotation), s = Math.sin(rotation)
  return points.map(([u, v]) => [x + c * u + s * v, z - s * u + c * v])
}

for (const place of places.filter(p => p.id !== 'gate')) {
  test(`Can walk from Gate 1 to ${place.name} and back`, () => {
    const route = getRoute('gate', place.id)
    const returnRoute = getRoute(place.id, 'gate')
    assert.ok(route && returnRoute)
    follow(route.points)
    follow(returnRoute.points)
  })
}

for (const id of ['laundry', 'boys-hostel-south', 'boys-hostel-north']) {
  test(`Stairs-free directions reach the ${id} approach`, () => {
    const stepFreeEdge = (a, b) => space.isStepFree(a, b) && space.isStepFree(b, a)
    assert.ok(getRoute('gate', id, { stairsFree: true, stepFreeEdge }))
  })
}

const throughDoors = [
  ['library', 'Central Library reading court', [[20.6, 30], [20.6, 22], [20.6, 3], [9.5, 3]]],
  ['library', 'Central Auditorium seats', [[-3.5, 30], [-3.5, 17.87], [-4.6, 17.87], [-4.6, 10.8]]],
  ['opd', 'OPD lobby and atrium', [[-7.6, -25], [-7.6, -16.5], [0, -16.5], [0, -7]]],
  ['cafeteria', 'Central Canteen from its north gate', [[0, -26.75], [0, -20], [0, -16]]],
  ['cafeteria', 'Central Canteen from the Block D side', [[13.7, -6], [8, -6], [6, -6]]],
  ['barrel-hall', 'the barrel-roof hall', [[16.25, 4], [13, 4], [0, 4]]],
]
for (const [id, name, points] of throughDoors) {
  test(`Can walk inside ${name} and back out`, () => {
    const waypoints = localPoints(id, points)
    const inside = follow(waypoints)
    follow([...waypoints].reverse(), inside)
  })
}

for (const [id, layout] of [['boys-hostel-south', boysHostelSouth], ['boys-hostel-north', boysHostelNorth]]) {
  test(`Can walk into and out of the ${id} entrance porch`, () => {
    const [x, z] = layout.entrance
    const points = [placeById.get(id).entrance, ...localPoints(id, [[x, z + 1.6]])]
    const inside = follow(points)
    follow([...points].reverse(), inside)
  })
}
