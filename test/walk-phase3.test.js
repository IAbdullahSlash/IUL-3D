import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { siteOutline } from '../src/campus-site.js'
import { assembleCampus } from '../src/campus-model.js'
import { modelParts } from '../src/model-kit.js'
import { placeById } from '../src/places.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { activityDurations, chooseActivity, createNpcSimulation, updateNpcState } from '../src/walk-npcs.js'
import { selectInteractable } from '../src/walk-interactions.js'

const scene = new Scene()
const parts = modelParts()
const grounds = assembleCampus(parts, scene)
const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape }, count: instances.length,
  getMatrixAt(index, out) { out.copy(instances[index][0]) },
}))
const space = walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()
const snap = (point) => space.spawn(point, 3)

const sequence = (...values) => { let i = 0; return () => values[i++ % values.length] }

test('every campus NPC finds clear ground at each of its stops', () => {
  const sim = createNpcSimulation(campusNpcs, { snap })
  assert.deepEqual(sim.npcs.map((npc) => npc.id), campusNpcs.map((npc) => npc.id))
  for (const npc of sim.npcs) for (const [x, y, z] of npc.anchors)
    assert.ok(space.clear(x, y, z, .3), `${npc.id} stands clear at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  assert.equal(sim.byId.get('zoya').partner, sim.byId.get('imran'))
})

test('an NPC can walk the straight line between its stops', () => {
  const sim = createNpcSimulation(campusNpcs, { snap })
  for (const npc of sim.npcs.filter((n) => n.anchors.length > 1)) {
    const [a, b] = npc.anchors
    const walker = space.spawn([a[0], a[2]], 0)
    for (let i = 0; i < 400 && Math.hypot(walker.x - b[0], walker.z - b[2]) > .05; i++) {
      const dx = b[0] - walker.x, dz = b[2] - walker.z, gap = Math.hypot(dx, dz), step = Math.min(gap, .05)
      space.advance(walker, dx / gap * step, dz / gap * step, 1 / 60, false, [], undefined, .3)
    }
    assert.ok(Math.hypot(walker.x - b[0], walker.z - b[2]) < .1, `${npc.id} reaches its second stop`)
  }
})

test('activities follow the weights and their duration ranges', () => {
  const npc = { def: { activities: { read: 1 } }, partner: null }
  const read = chooseActivity(npc, sequence(.5, .5))
  assert.equal(read.state, 'read')
  assert.ok(read.timer >= activityDurations.read[0] && read.timer <= activityDurations.read[1])
  const lonely = chooseActivity({ def: { activities: { talk: 1, wait: 1 } }, partner: null }, sequence(.1, .5))
  assert.equal(lonely.state, 'wait', 'nobody to talk to')
})

test('an NPC walks to its stop, does something, then sets off again', () => {
  const npc = {
    def: { activities: { wait: 1 } }, anchors: [[0, 0, 0], [2, 0, 0]], x: 0, y: 0, z: 0, yaw: 0, stop: 1,
    state: 'walk', timer: 0, speed: 1, phase: 0, swing: 0, bob: 0, partner: null, talkingTo: null,
  }
  for (let i = 0; i < 150 && npc.state === 'walk'; i++) updateNpcState(npc, 1 / 60, null, sequence(.5), i / 60)
  assert.equal(npc.state, 'wait')
  assert.equal(npc.x, 2)
  updateNpcState(npc, npc.timer + .01, null, sequence(.5), 3)
  assert.equal(npc.state, 'walk')
  assert.equal(npc.stop, 0)
})

test('an NPC stops for the walker and faces them during a conversation', () => {
  const npc = {
    def: { activities: { wait: 1 } }, anchors: [[0, 0, 0], [0, 0, 5]], x: 0, y: 0, z: 0, yaw: 0, stop: 1,
    state: 'walk', timer: 0, speed: 1, phase: 0, swing: 0, bob: 0, partner: null, talkingTo: null,
  }
  updateNpcState(npc, .5, { x: 0, z: .8 }, sequence(.5), 0)
  assert.equal(npc.z, 0, 'waits for the walker ahead')
  updateNpcState(npc, .5, { x: 0, z: -.8 }, sequence(.5), 0)
  assert.ok(npc.z > 0, 'a walker behind does not block')
  npc.talkingTo = 'walker'
  for (let i = 0; i < 120; i++) updateNpcState(npc, 1 / 60, { x: 3, z: npc.z }, sequence(.5), i / 60)
  assert.ok(Math.abs(npc.yaw - Math.PI / 2) < .05, 'turns toward the walker')
})

test('the walker can talk to the nearest NPC ahead, not one behind', () => {
  const npcs = [{ id: 'ahead', x: 0, y: 0, z: -2.5 }, { id: 'behind', x: 0, y: 0, z: 2 }, { id: 'far', x: 0, y: 0, z: -6 }]
  const pose = { x: 0, y: 0, z: 0 }
  assert.equal(selectInteractable(pose, 0, npcs)?.id, 'ahead', 'heading 0 looks toward -z')
  assert.equal(selectInteractable(pose, Math.PI, npcs)?.id, 'behind')
  assert.equal(selectInteractable(pose, Math.PI / 2, npcs), null, 'nobody within the view cone')
  assert.equal(selectInteractable(pose, Math.PI / 2, [{ id: 'touch', x: 0, y: 0, z: 1 }])?.id, 'touch')
})

test('NPCs block the walker and far ones update less often', () => {
  const sim = createNpcSimulation(campusNpcs, { snap })
  const rohan = sim.byId.get('rohan')
  const shapes = sim.obstaclesNear({ x: rohan.x, z: rohan.z })
  assert.ok(shapes.some((shape) => Math.abs(shape.x - rohan.x) < 1e-9 && shape.radius === .3))
  const before = rohan.sleep
  sim.update(.1, { x: rohan.x + 200, z: rohan.z })
  assert.ok(rohan.sleep > before, 'a distant NPC banks time instead of updating')
})
