import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { cellDistance, selectVisibleCells } from '../src/walk-world-budget.js'
import { qualityProfile } from '../src/walk-quality.js'

const cell = (minX, minZ, maxX, maxZ, userData = {}) => ({
  visible: true, userData: { cell: `${minX},${minZ}`, ...userData },
  boundingBox: new Box3(new Vector3(minX, 0, minZ), new Vector3(maxX, 30, maxZ)),
})

test('a cell is as near as its closest edge', () => {
  const mesh = cell(0, 0, 160, 160)
  assert.equal(cellDistance(mesh, 80, 80), 0, 'inside')
  assert.equal(cellDistance(mesh, 200, 80), 40)
  assert.equal(cellDistance(mesh, 190, 200), 50)
})

test('walk mode draws only cells within range, and never a layer that is off', () => {
  const near = cell(0, 0, 160, 160), far = cell(500, 0, 660, 160)
  const hidden = cell(0, 160, 160, 320, { layerOn: false })
  const whole = { visible: true, userData: {} }
  assert.equal(selectVisibleCells([near, far, hidden, whole], { x: 80, z: 80 }, 300), 1)
  assert.deepEqual([near.visible, far.visible, hidden.visible, whole.visible], [true, false, false, true], 'unsplit batches are left alone')
  // Leaving walk mode restores every cell whose layer is on.
  selectVisibleCells([near, far, hidden], null, 0)
  assert.deepEqual([near.visible, far.visible, hidden.visible], [true, true, false])
})

test('thin detail cells stop at their shorter range; solid cells reach further', () => {
  const solid = cell(200, 0, 360, 160), detail = cell(200, 0, 280, 80, { detail: true })
  selectVisibleCells([solid, detail], { x: 0, z: 40 }, 300, 180)
  assert.deepEqual([solid.visible, detail.visible], [true, false], '200 m away: the building shows, its thin trim does not')
  selectVisibleCells([solid, detail], { x: 50, z: 40 }, 300, 180)
  assert.equal(detail.visible, true, 'within 180 m the trim is back')
  for (const tier of ['low', 'standard', 'high']) {
    const { drawRange, detailRange } = qualityProfile(tier, 0)
    // A 25 cm part is about a pixel wide at 250 m on a 1080p screen; stay well inside that.
    assert.ok(detailRange < drawRange && detailRange >= 150 && detailRange <= 250, tier)
  }
})

test('draw range grows with the graphics tier', () => {
  const ranges = ['low', 'standard', 'high'].map((tier) => qualityProfile(tier, 0).drawRange)
  assert.ok(ranges[0] < ranges[1] && ranges[1] < ranges[2])
  assert.ok(ranges[0] >= 200, 'haze hides about 84% at 250 m by day; keep at least 200 m')
})
