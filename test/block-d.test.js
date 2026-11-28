import assert from 'node:assert/strict'
import test from 'node:test'
import {
  blockDArrays, blockDArraySize, blockDFront, blockDParkedBikes, blockDPlanting,
  blockDPorticoRoof, blockDWings, blockDYaw,
} from '../src/block-d-layout.js'
import { getRoute, paths, placeById } from '../src/places.js'

test('Block D solar arrays stay on the roof around the open courtyard', () => {
  const roofs = [...blockDWings, blockDPorticoRoof]
  for (const [x, z] of blockDArrays) {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const cornerX = x + side * blockDArraySize.w / 2
        const cornerZ = z + end * blockDArraySize.d / 2
        assert.ok(roofs.some(roof =>
          Math.abs(cornerX - roof.x) < roof.w / 2 && Math.abs(cornerZ - roof.z) < roof.d / 2),
        `Roof under the array corner at ${cornerX}, ${cornerZ}`)
      }
    }
  }
})

test('the Block D path reaches the central steps through a clear forecourt', () => {
  const place = placeById.get('block-d')
  const route = getRoute('gate', place.id)
  const angle = place.rotation + blockDYaw
  const c = Math.cos(angle), s = Math.sin(angle)
  const intoCourt = ([x, z]) => {
    const dx = x - place.x, dz = z - place.z
    return [c * dx - s * dz, s * dx + c * dz]
  }
  const [x, z] = intoCourt(route.points.at(-1))
  assert.ok(Math.abs(x) < 0.1)
  assert.ok(z > blockDFront + 2 && z < blockDFront + 3)

  const approach = paths.find(path => path.name === 'Block D approach')
  const [start, end] = approach.points.map(intoCourt)
  const lowerZ = Math.min(start[1], end[1]) - approach.width / 2
  const upperZ = Math.max(start[1], end[1]) + approach.width / 2
  for (const bed of blockDPlanting) {
    const spansPath = bed.x + bed.w / 2 > start[0] && bed.x - bed.w / 2 < end[0]
    if (spansPath) assert.ok(bed.z + bed.d / 2 < lowerZ || bed.z - bed.d / 2 > upperZ)
  }
  for (const { offset } of blockDParkedBikes) assert.ok(-offset[0] - 1.1 > upperZ)
})
