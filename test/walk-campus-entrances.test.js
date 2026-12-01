import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { campusPaths, siteOutline } from '../src/campus-site.js'
import { assembleCampus } from '../src/campus-model.js'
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

function follow(points, endpointTolerance = .12) {
  const position = space.spawn(points[0], 0)
  assert.ok(position, `Approach is blocked at ${points[0].join(', ')}`)
  for (const [index, [x, z]] of points.slice(1).entries()) {
    const frames = Math.ceil(Math.hypot(position.x - x, position.z - z) / .045) + 70
    for (let frame = 0; frame < frames; frame++) {
      const dx = x - position.x, dz = z - position.z, remaining = Math.hypot(dx, dz)
      if (remaining < .03) break
      const scale = Math.min(1, .045 / remaining)
      space.advance(position, dx * scale, dz * scale, 1 / 60, false)
    }
    const tolerance = index === points.length - 2 ? endpointTolerance : .2
    assert.ok(Math.hypot(position.x - x, position.z - z) <= tolerance, `Path is blocked before ${x}, ${z}`)
  }
}

function localPoints(id, points) {
  const {x, z, rotation} = placeById.get(id)
  const c = Math.cos(rotation), s = Math.sin(rotation)
  return points.map(([u, v]) => [x + c * u + s * v, z - s * u + c * v])
}

const exteriorDoorMarker = new Set(['laundry', 'boys-hostel-south', 'boys-hostel-north'])
const outdoor = new Set(['gate', 'ground', 'garden', 'parking'])
for (const place of places.filter(p => !outdoor.has(p.kind))) {
  test(`${place.name} approach reaches its modeled entrance`, () => {
    const route = getRoute('gate', place.id)
    assert.ok(route)
    // Begin on the actual terminal approach, or the previous junction for a direct approach.
    const approach = campusPaths.find(path => path.name === `${place.shortName} approach`)
    const points = route.points.slice(approach ? -3 : -2)
    follow(points, exteriorDoorMarker.has(place.id) ? .66 : .12)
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
for (const [id, name, points] of throughDoors)
  test(`Can walk inside ${name}`, () => follow(localPoints(id, points)))
