import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, BoxGeometry, InstancedMesh, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { cellDistance, createWalkRenderer, selectVisibleCells } from '../src/walk-world-budget.js'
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

test('a turn reveals a sparse batch, including a long piece whose centre is outside the view', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 120)
  const mesh = new InstancedMesh(new BoxGeometry(), undefined, 2)
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(-50, 0, -5))
  mesh.setMatrixAt(1, new Matrix4().makeScale(20, 1, 1).setPosition(50, 0, -5))
  scene.add(mesh)
  const views = []
  const render = createWalkRenderer({ shadowMap: {}, render() { views.push(mesh.visible) } }, scene, [mesh])
  render(camera)
  camera.rotation.y = Math.PI / 2
  render(camera)
  camera.rotation.y = 0
  camera.position.x = 39
  render(camera)
  camera.position.x = 0
  render(camera)
  assert.deepEqual(views, [false, true, true, false])
  assert.equal(mesh.visible, true)
})

test('shadow refresh includes off-camera casters and a failed draw leaves layers and distance choices intact', () => {
  const scene = new Scene(), camera = new PerspectiveCamera()
  const [behind, disabled] = [true, false].map(visible => {
    const mesh = new InstancedMesh(new BoxGeometry(), undefined, 1)
    mesh.position.z = 15
    mesh.visible = visible
    scene.add(mesh)
    return mesh
  })
  const shadowMap = { autoUpdate: false, needsUpdate: true }
  const renderer = { shadowMap, render() {
    assert.equal(behind.visible, shadowMap.needsUpdate || shadowMap.autoUpdate)
    assert.equal(disabled.visible, false)
    if (!behind.visible) throw new Error('draw failed')
  } }
  const render = createWalkRenderer(renderer, scene, [behind, disabled])
  render(camera)
  shadowMap.needsUpdate = false
  assert.throws(() => render(camera), /draw failed/)
  assert.ok(behind.visible && !disabled.visible)
  shadowMap.autoUpdate = true
  render(camera)
})
