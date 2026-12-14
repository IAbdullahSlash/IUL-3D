import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseRoomEntrance, createBlockBRouter, walkRooms } from '../src/block-b-navigation.js'
import { createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
import { blockBZoneLabel } from '../src/interior-world.js'
import { decodeWalkView, encodeWalkView } from '../src/walk-viewpoints.js'
import { createWalkingView } from '../src/walking.js'

const space = createBlockBInteriorSpace()
const router = createBlockBRouter(space)
const doors = getBlockBPortals()
function testWalker(t) {
  globalThis.document = new EventTarget()
  globalThis.window = new EventTarget()
  const view = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(),
    reducedMotion: { matches: true }, createSpace: () => space,
    createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus: text => assert.fail(text + JSON.stringify(view.pose)),
  })
  t.after(() => { view.dispose(); delete globalThis.window; delete globalThis.document })
  return view
}

for (const { id, interior } of doors) for (const room of walkRooms) {
  test(id + ' door to ' + room.code + ' and back by the active path follower', t => {
    const view = testWalker(t)
    view.startViewIn({ ...interior.spawn, heading: 0, pitch: 0, zoom: 4 }, { space, interior: 'block-b-interior' })
    assert.ok(view.pose)
    const travel = destination => {
      const plan = router.route(view.pose, destination)
      assert.ok(plan)
      let arrived = 0
      assert.ok(view.followPath(plan.points, { endHeight: plan.endHeight, onArrive: () => arrived++ }))
      for (let i = 0; i < 3000 && view.autoWalking; i++) view.update(1 / 30, [])
      assert.equal(arrived, 1, JSON.stringify(view.pose))
      assert.ok(Math.abs(view.pose.y - plan.endHeight) < .15)
    }
    travel(room.code)
    assert.ok(blockBZoneLabel(view.pose).includes(room.code), blockBZoneLabel(view.pose))
    const saved = decodeWalkView(encodeWalkView({ ...view.snapshot, world: 'block-b' }))
    assert.equal(saved.world, 'block-b')
    assert.ok(view.startViewIn(saved, { space, interior: 'block-b-interior' }))
    assert.ok(blockBZoneLabel(view.pose).includes(room.code))
    travel(id)
    const { x0, x1, z0, z1 } = interior.exitTrigger
    assert.ok(view.pose.x > x0 && view.pose.x < x1 && view.pose.z > z0 && view.pose.z < z1)
  })
}

test('all room pairs route on the correct floor even at the maximum frame interval', t => {
  const view = testWalker(t)
  for (const start of walkRooms) for (const end of walkRooms) {
    if (start === end) continue
    const spawn = router.route(doors[0].interior.spawn, start.code).path.at(-1)
    assert.ok(view.startViewIn({ ...spawn, heading: 0, pitch: 0, zoom: 4 }, { space, interior: 'block-b-interior' }))
    const plan = router.route(view.pose, end.code)
    assert.ok(plan, start.code + ' to ' + end.code)
    assert.equal(!!router.route(view.pose, end.code, true), start.floor === end.floor)
    let arrivals = 0
    assert.ok(view.followPath(plan.points, { endHeight: plan.endHeight, onArrive: () => arrivals++ }))
    for (let i = 0; i < 800 && view.autoWalking; i++) view.update(.24, [])
    assert.equal(arrivals, 1)
    assert.ok(blockBZoneLabel(view.pose).includes(end.code), start.code + ' to ' + end.code)
  }
})

test('room planner rejects unmodeled destinations and unsupported floor changes', () => {
  assert.equal(walkRooms.length, 6)
  const start = doors[0].interior.spawn
  for (const id of ['B111', 'yuba', 'B139', 'B117', 'B115']) assert.equal(router.route(start, id, true), null)
  for (const id of ['B008', 'B009', 'B017']) assert.ok(router.route(start, id, true))
  const lab = router.route(start, 'B139').path.at(-1)
  assert.equal(router.route(lab, 'east', true), null)
  assert.ok(router.route(lab, 'B115', true))
})

test('door choice includes the indoor path and can change with campus access', () => {
  const best = chooseRoomEntrance(router, 'B017', door => ({ distance: door.id === 'west' ? 13 : 12 }))
  assert.equal(best.door.id, 'west')
  const alternate = chooseRoomEntrance(router, 'B017', door => door.id === 'east' ? { distance: 12 } : null)
  assert.equal(alternate.door.id, 'east')
})
