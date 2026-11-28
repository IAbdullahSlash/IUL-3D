import assert from 'node:assert/strict'
import test from 'node:test'
import { hospitalConnectors } from '../src/clinical-layouts.js'
import { libraryLayout } from '../src/library-layout.js'
import { getRoute, paths, placeById } from '../src/places.js'
import { blockEArrays, blockEWings, blockFArrays, blockFLayout, courtWings } from '../src/teaching-layouts.js'

function localPoint(place, [x, z]) {
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation)
  const dx = x - place.x, dz = z - place.z
  return [c * dx - s * dz, s * dx + c * dz]
}

test('the library and auditorium routes end at distinct doors on the avenue side', () => {
  const library = placeById.get('library')
  const endpoints = ['library', 'auditorium'].map(id => {
    const route = getRoute('gate', id)
    return localPoint(library, route.points.at(-1))
  })
  assert.ok(endpoints.every(([, z]) => z > libraryLayout.d / 2))
  assert.ok(endpoints[0][0] - endpoints[1][0] > 20)
})

test('the hospital approach stays outside the stepped ward footprint', () => {
  const hospital = placeById.get('hospital')
  const approach = paths.find(path => path.kind === 'walk' && path.name === 'Integral Hospital approach')
  const frontage = hospitalConnectors.reduce((z, wing) => Math.max(z, wing.z + wing.d / 2), 0)
  assert.ok(approach.points.every(point => localPoint(hospital, point)[1] > frontage + approach.width / 2))
})

test('Blocks E and F keep their solar racks outside the open roof courts', () => {
  const fWings = courtWings(blockFLayout.w, blockFLayout.d, blockFLayout.court)
  const groups = [
    { arrays: blockEArrays, roofs: blockEWings, halfDepth: 1.105 },
    { arrays: blockFArrays.map(([x, z]) => [x, z, 3.82]), roofs: fWings, halfDepth: 1.065 },
  ]
  for (const { arrays, roofs, halfDepth } of groups) {
    for (const [x, z, width] of arrays) {
      for (const dx of [-width / 2, 0, width / 2]) {
        for (const dz of [-halfDepth, 0, halfDepth]) {
          assert.ok(roofs.some(roof =>
            Math.abs(x + dx - roof.x) <= roof.w / 2 + 0.01 &&
            Math.abs(z + dz - roof.z) <= roof.d / 2 + 0.01),
          `Solar rack at ${x}, ${z} sits fully on a modeled roof`)
        }
      }
    }
  }
})
