import test from 'node:test'
import assert from 'node:assert/strict'
import { getRoute, placeById } from '../src/places.js'
import {
  entryDoors, frontEdge, frontWing, panelDepth, panelRowSpacing,
  rearWings, solarRuns, stairPavilions,
} from '../src/block-b-layout.js'

test('the Block B approach meets a stairway on the lawn-side apron', () => {
  const place = placeById.get('block-b')
  const [x, z] = getRoute('gate', place.id).points.at(-1)
  const dx = x - place.x, dz = z - place.z
  const c = Math.cos(place.rotation), s = Math.sin(place.rotation)
  const along = c * dx - s * dz - frontWing.x
  const outward = s * dx + c * dz - frontEdge
  assert.ok(entryDoors.some(door => Math.abs(along - door) < 0.1))
  assert.ok(outward >= 1 && outward <= 2)
})

test('each Block B solar array fits on a wing and clears the roof pavilions', () => {
  const wings = [...rearWings, frontWing]
  for (const run of solarRuns) {
    const halfDepth = ((run.rows - 1) * panelRowSpacing + panelDepth) / 2
    const roof = wings.find(wing =>
      Math.abs(run.x - wing.x) + run.w / 2 <= wing.w / 2 &&
      Math.abs(run.z - wing.z) + halfDepth <= wing.d / 2)
    assert.ok(roof, `Roof under array at ${run.x}, ${run.z}`)
    assert.equal(roof.h, run.h)
    for (const head of stairPavilions) {
      const overlaps = Math.abs(run.x - head.x) < (run.w + head.w) / 2 &&
        Math.abs(run.z - head.z) < halfDepth + head.d / 2
      assert.ok(!overlaps, `Pavilion clearance at ${head.x}, ${head.z}`)
    }
  }
})
