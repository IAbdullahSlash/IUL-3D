// Gate-by-gate model audit for the field team. Modeled reachability cannot
// establish access rights, ramp slopes or opening hours on campus.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { campusWalkSpace } from './campus-walk-space.mjs'
import { getRoute, hasStairEntrance, places } from '../src/places.js'
import { createWalkingView } from '../src/walking.js'
import { indoorStops, planIndoorStop } from '../src/indoor-stops.js'
import { createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
import { chooseRoomEntrance, createBlockBRouter, walkRooms } from '../src/block-b-navigation.js'
import { planWalkPath } from '../src/walk-navigation.js'

globalThis.window = new EventTarget()
globalThis.document = new EventTarget()
const walker = createWalkingView({
  host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
  createSpace: campusWalkSpace, createAvatar: () => ({ update() {}, dispose() {} }),
  onChange() {}, invalidate() {}, onAutoStatus: text => assert.fail(text),
})
const options = { stairsFree: true, stepFreeEdge: walker.stepFreeEdge }
const blockB = createBlockBRouter(createBlockBInteriorSpace())
const rows = []

function record(gate, name, kind, distance, outward, back, question) {
  const metres = path => path ? Math.round(path.distance) : 'No modeled path'
  rows.push([gate.name, name, kind, Math.round(distance), metres(outward), metres(back), question])
}

function checkWalk(plan, label) {
  if (!plan) return
  for (let i = 1; i < plan.points.length; i++) {
    assert.ok(walker.stepFreeEdge(plan.points[i - 1], plan.points[i]), label + ' step on leg ' + i)
  }
  let arrivals = 0
  assert.ok(walker.followPath(plan.points, { endHeight: plan.endHeight, arrivalRadius: .6, onArrive: () => arrivals++ }))
  for (let i = 0; i < 4200 && walker.autoWalking; i++) walker.update(.24, [])
  const [x, z] = plan.points.at(-1)
  assert.equal(arrivals, 1, label)
  assert.ok(Math.hypot(x - walker.pose.x, z - walker.pose.z) < .36, label)
}

function checkGate(gate) {
  const origin = gate.entrance
  for (const place of places) {
    if (place === gate) continue
    const route = getRoute(gate.id, place.id)
    assert.ok(route, place.name)
    const outward = getRoute(gate.id, place.id, options)
    const back = getRoute(place.id, gate.id, options)
    const note = place.kind === 'gate' ? 'Confirm gate hours and entry permission.'
      : place.category === 'Residential' ? 'Exterior approach only. Ask hostel staff about visitor access.'
      : hasStairEntrance(place.id) ? 'Modeled stairs at the main entrance. Check alternatives on site.'
      : 'Approach only. Confirm entry and actual step-free access.'
    record(gate, place.name, 'Campus', route.distance, outward, back, note)
  }
  for (const stop of indoorStops) {
    const label = gate.name + ' to ' + stop.name
    assert.ok(walker.start(origin, 0, 0))
    const route = planIndoorStop(walker, stop)
    assert.ok(route, label)
    const outward = planIndoorStop(walker, stop, true)
    checkWalk(outward, label)
    assert.ok(walker.start(stop.point, 0, 0))
    const back = planIndoorStop(walker, { point: origin }, true)
    checkWalk(back, label + ' return')
    const expected = ['opd-lobby', 'opd-atrium', 'canteen-north', 'canteen-east', 'medical-lobby', 'gym-floor']
    assert.equal(!!outward, expected.includes(stop.code), label)
    assert.equal(!!back, expected.includes(stop.code), label + ' return')
    record(gate, stop.name, 'Indoor', route.distance, outward, back, hasStairEntrance(stop.placeId)
      ? 'Modeled main entrance has stairs. Verify any ramp or lift.'
      : 'Confirm visitor permission and the full indoor path.')
  }
  // The two front doors connect separate coordinate systems. Verify both
  // exterior thresholds before counting any room as reachable without stairs.
  assert.ok(walker.start(origin, 0, 0))
  const approaches = new Map()
  for (const { id, exterior: { exitSpawn, triggerCenter } } of getBlockBPortals()) {
    const approach = planWalkPath(origin, { point: exitSpawn }, (to, from) => walker.canReach(to, from))
    assert.ok(approach && walker.canReach(triggerCenter, exitSpawn), gate.name + ' to ' + id)
    approaches.set(id, approach)
    assert.equal(walker.isStepFree(exitSpawn, triggerCenter), false)
    assert.equal(walker.isStepFree(triggerCenter, exitSpawn), false)
  }
  for (const room of walkRooms) {
    const choice = chooseRoomEntrance(blockB, room.code, door => approaches.get(door.id))
    assert.ok(choice, room.code)
    record(gate, room.code + ' · Level ' + room.floor, 'Block B', choice.cost, null, null,
      'Both modeled front doors have steps. Verify entrance and lift access with staff.')
  }
}

try {
  const gates = places.filter(place => place.kind === 'gate')
  assert.equal(gates.length, 3)
  for (const gate of gates) checkGate(gate)
  if (process.argv[2]) {
    const headings = ['Origin', 'Destination', 'Type', 'Standard outward (m)', 'Stairs-free outward (m)', 'Stairs-free return (m)', 'Field check needed']
    const csv = [headings, ...rows].map(row => row.map(value => typeof value === 'number' ? value
      : '"' + value.replaceAll('"', '""') + '"').join(',')).join('\r\n')
    await writeFile(process.argv[2], csv + '\r\n')
  }
  console.log(rows.length, 'gate and destination pairs checked.', rows.filter(r => typeof r[4] === 'number' && typeof r[5] === 'number').length, 'with stairs-free directions both ways.')
} finally {
  walker.dispose()
}
