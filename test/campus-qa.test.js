import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { assembleCampus } from '../src/campus-model.js'
import { siteOutline } from '../src/campus-site.js'
import { buildingProfiles } from '../src/campus-directory.js'
import { campusNpcs, stopPoint } from '../src/campus-npcs.js'
import { landmarkZones } from '../src/campus-walk-data.js'
import { blockBSideDoor } from '../src/block-b-layout.js'
import { buildBlockBInteriorData, createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { usableTransform } from '../src/export-model.js'
import { modelParts } from '../src/model-kit.js'
import { doorStretchStart, placeById, places, router } from '../src/places.js'
import { createNpcSimulation } from '../src/walk-npcs.js'
import { labelFit, maxScreenWidth } from '../src/walk-signposts.js'
import { selectLandmarkZone } from '../src/walk-landmarks.js'
import { decodeWalkView, encodeWalkView, getViewpoints, saveViewpoints } from '../src/walk-viewpoints.js'
import { walkSpaceFromScene } from '../src/walk-space.js'

// Regression checks for the campus review of main 5877a49 (docs/qa on the
// fix/campus-access-and-traffic branch). Each test names its finding.

const scene = new Scene()
const parts = modelParts()
const grounds = assembleCampus(parts, scene)
const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape }, count: instances.length,
  getMatrixAt(index, out) { out.copy(instances[index][0]) },
}))
const space = walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()
// The walker's reachability test, as in walking.js canReach: a straight swept walk.
function canReach([x, z], from) {
  const ground = space.spawn([x, z], 0)
  const sample = from ? space.spawn(from, 0) : null
  if (!ground || !sample) return false
  const end = space.traverse([sample.x, sample.z], [x, z], sample.y)
  return end !== null && Math.abs(end - ground.y) <= .5
}
const ringAround = ({ x, z }) => [1.5, 3].flatMap(r => Array.from({ length: 8 }, (_, i) =>
  [x + Math.cos(i * Math.PI / 4) * r, z + Math.sin(i * Math.PI / 4) * r]))

test('01: the walk HUD groups the place, Route and Find, a guide and directions in reading order', () => {
  const main = readFileSync('src/main.js', 'utf8')
  const column = main.slice(main.indexOf('<div class="walk-location">'), main.indexOf('<div class="walk-buttons"><span id="walk-clock"'))
  const order = ['class="walk-origin"', 'data-action="choose-walk-route"', 'id="walk-escort"', 'id="walk-guidance-panel"', 'id="walk-recover"']
  const at = order.map(marker => column.indexOf(marker))
  assert.ok(at.every(i => i >= 0), 'every control is in the left column')
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'in that order')
  const css = readFileSync('src/style.css', 'utf8')
  const rule = selector => css.slice(css.indexOf(selector + ' {'), css.indexOf('}', css.indexOf(selector + ' {')))
  for (const selector of ['.walk-wayfinding', '.walk-escort']) assert.doesNotMatch(rule(selector), /position: absolute/, `${selector} flows instead of floating over Route and Find`)
})

test('02: the animated Walk character crosses into Block B and back with the camera', () => {
  const source = readFileSync('src/scene.js', 'utf8')
  const extras = source.slice(source.indexOf('const attachWalkExtras'), source.indexOf('const walking=createWalkingView'))
  assert.match(extras, /'Walk character'/, 'the world transfer moves the animated character')
  assert.match(source, /activeWorld==='block-b' && blockBInterior\.scene \? blockBInterior\.scene : world/, 'a character that loads indoors joins Block B')
})

test('03: a viewpoint keeps its world, so a Block B spot reopens inside and old links stay outdoors', () => {
  const reception = { x: 3.1, y: 0, z: 21.55, heading: 0, pitch: -.105, zoom: 4, world: 'block-b' }
  const link = encodeWalkView(reception)
  assert.equal(link, '3.1,0,21.55,0,-0.105,4,block-b')
  assert.deepEqual(decodeWalkView(new URLSearchParams({ walk: link }).get('walk')), reception)
  // A link from before worlds were saved is a campus position.
  const old = decodeWalkView('-100.42548168469133,0.7,-3.486632289800851,0.466,-0.105,4')
  assert.equal(old.world, undefined)
  assert.equal(encodeWalkView(old), '-100.42548168469133,0.7,-3.486632289800851,0.466,-0.105,4')
  for (const bad of ['3.1,0,21.55,0,-0.105,4,library', '3.1,0,21.55,0,-0.105,4,block-b,1', '3.1,0,21.55,0,-0.105,block-b'])
    assert.equal(decodeWalkView(bad), null, bad)
  const store = new Map(), storage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) }
  saveViewpoints(storage, [{ name: 'Reception', view: reception }])
  assert.deepEqual(getViewpoints(storage), [{ name: 'Reception', view: reception }])
  // The pose is standable in Block B and not on the campus, which is why the world matters.
  const interior = createBlockBInteriorSpace(buildBlockBInteriorData())
  assert.ok(interior.restore(reception), 'reception has room for the walker indoors')
  assert.equal(space.restore(reception), null, 'the same numbers are inside a building outdoors')
})

test('04: a guide at Block B can start from anywhere around Nandini, via the porch if need be', () => {
  // The review's failing start, on the lawn sunk below the walk's kerbs.
  for (const to of ['library', 'examination-cell']) {
    const route = router.route({ from: { point: [-101.55, 4.86] }, to: { placeId: to }, options: { canReach } })
    assert.ok(route.ok, `${to}: ${route.code}`)
    for (let i = 1; i < route.points.length && route.legs[0].name === null; i++) {
      if (dist(route.points[i - 1], route.points[0]) > route.legs[0].distance) break
      assert.ok(canReach(route.points[i], route.points[i - 1]), `${to}: the way out is walkable, leg ${i}`)
    }
  }
  const nandini = campusNpcs.find(npc => npc.id === 'nandini')
  for (const stop of nandini.stops) {
    const anchor = space.spawn(stopPoint(nandini, stop), 3)
    for (const point of ringAround(anchor)) {
      if (!space.spawn(point, 0)) continue
      for (const to of ['library', 'examination-cell']) {
        const route = router.route({ from: { point }, to: { placeId: to }, options: { canReach } })
        assert.ok(route.ok, `from ${point.map(v => v.toFixed(2))} to ${to}: ${route.code}`)
      }
    }
  }
})

test('05: an entrance label fades near the camera and never spans the whole view', () => {
  const portrait = new PerspectiveCamera(70, 390 / 844)
  assert.equal(labelFit(2, 1.9, portrait).opacity, 0)
  assert.equal(labelFit(12, 1.9, portrait).opacity, 1)
  for (const zoom of [1, 1.5]) {
    portrait.zoom = zoom
    portrait.updateProjectionMatrix()
    for (const depth of [3.5, 5, 8, 12]) {
      const { scale } = labelFit(depth, 1.9, portrait)
      const halfWidth = 1.9 * scale / 2
      const left = new Vector3(.5 - halfWidth, 0, -depth).project(portrait)
      const right = new Vector3(.5 + halfWidth, 0, -depth).project(portrait)
      const share = (right.x - left.x) / 2
      assert.ok(share <= maxScreenWidth + 1e-9, `${depth} m at zoom ${zoom}: ${share.toFixed(2)} of the view`)
    }
  }
  const source = readFileSync('src/walk-signposts.js', 'utf8')
  assert.doesNotMatch(source.slice(source.indexOf('function fit'), source.indexOf('function update')), /marker/, 'the ground ring stays')
})

test('06: campus NPCs keep their feet on the ground while they roam', () => {
  const groundAt = (x, z, y) => space.supportAt(x, z, y)?.y ?? space.spawn([x, z], 0)?.y
  const sim = createNpcSimulation(campusNpcs, { snap: p => space.spawn(p, 3), groundAt })
  assert.equal(sim.npcs.length, campusNpcs.length, 'every NPC has its stops')
  for (const npc of sim.npcs) {
    const [a, b = a] = npc.anchors
    assert.ok(Math.abs(a[1] - b[1]) < .05, `${npc.id}'s stops are on one level`)
  }
  const peak = new Map()
  for (let tick = 0; tick < 1800; tick++) {
    sim.update(.1, null)
    for (const npc of sim.npcs) {
      const support = groundAt(npc.x, npc.z, npc.y)
      if (Number.isFinite(support)) peak.set(npc.id, Math.max(peak.get(npc.id) ?? 0, Math.abs(npc.y - support)))
    }
  }
  for (const [id, gap] of peak) assert.ok(gap < .2, `${id} strays ${gap.toFixed(3)} m from the ground`)
})

test('07: the standalone preview carries the Walk characters instead of fetching them', () => {
  const loader = readFileSync('src/walk-character.js', 'utf8'), preview = readFileSync('scripts/export-preview.mjs', 'utf8')
  assert.match(loader, /const embeddedFiles = \{\}/)
  assert.equal((loader.match(/loader\.loadAsync\(fileUrl\(/g) ?? []).length, 3, 'characters, rig clips and crowd figures all look there first')
  assert.match(preview, /public\/models\/characters/)
  assert.match(preview, /const embeddedFiles = \$\{JSON\.stringify\(characterFiles\)\}/)
})

test('08: Walk here at Block A starts by its court door, named Block A, and the copy agrees', () => {
  const blockA = placeById.get('block-a')
  const start = doorStretchStart(blockA)
  assert.ok(start, 'Block A has a near-door start')
  assert.ok(dist(start.point, blockA.entrance) < 8, 'a few metres from the door')
  assert.equal(selectLandmarkZone({ x: start.point[0], z: start.point[1] }, null, landmarkZones)?.label, 'Academic Block A')
  assert.ok(space.spawn(start.point, 2), 'on clear ground')
  for (const place of places.filter(p => p !== blockA)) assert.equal(doorStretchStart(place), null, `${place.id} keeps its own start`)
  assert.doesNotMatch(readFileSync('README.md', 'utf8'), /Block A shares/)
  assert.match(blockA.description, /end outside that door/)
})

test('09: Yuba Coffee and Food Le Cafe can be found and walked to, never through the shut side door', () => {
  const blockB = placeById.get('block-b'), c = Math.cos(blockB.rotation), s = Math.sin(blockB.rotation)
  const sideDoor = [blockB.x + c * blockBSideDoor.x + s * blockBSideDoor.z, blockB.z - s * blockBSideDoor.x + c * blockBSideDoor.z]
  for (const [id, alias] of [['yuba-coffee', 'Yuba Coffee'], ['food-le-cafe', 'Food Le Cafe']]) {
    const place = placeById.get(id)
    assert.ok(place, `${id} is a place`)
    assert.ok(buildingProfiles[id].aliases.includes(alias), `${alias} is searchable`)
    for (const from of ['gate', 'block-d', 'library', 'block-b']) {
      const route = router.route({ from: { placeId: from }, to: { placeId: id } })
      assert.ok(route.ok, `${from} to ${id}`)
      assert.match(route.steps.at(-1), new RegExp(`Arrive at ${place.name}`))
      for (let i = 1; i < route.points.length; i++)
        assert.ok(segmentDistance(sideDoor, route.points[i - 1], route.points[i]) > 3, `${from} to ${id} keeps clear of the side door`)
    }
    // The link to each café is walkable both ways.
    const link = router.graph.edges.filter(e => e.name === `${place.shortName} link`)
    assert.ok(link.length, `${id} has its routing link`)
    for (const edge of link) assert.ok(canReach(edge.b, edge.a) && canReach(edge.a, edge.b), `${edge.name} is walkable`)
  }
})

test('10: a model downloaded after walking has no collapsed or non-finite transforms', () => {
  assert.equal(usableTransform(new Matrix4()), true)
  assert.equal(usableTransform(new Matrix4().makeScale(.02, .014, .04)), true, 'thin parts stay')
  assert.equal(usableTransform(new Matrix4().makeScale(0, 0, 0)), false, 'a figure hidden for its stand-in')
  assert.equal(usableTransform(new Matrix4().set(NaN, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)), false)
  const source = readFileSync('src/scene.js', 'utf8')
  assert.match(source, /crowdCharacters\.clear\(\);actors\.redraw\(\)/, 'leaving Walk mode draws the handed-back students again')
})

function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]) }
function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz
  const t = length2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length2)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)
}
