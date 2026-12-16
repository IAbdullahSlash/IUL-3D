import assert from 'node:assert/strict'
import test from 'node:test'
import { campusPaths } from '../src/campus-site.js'
import { createWalkingGroup, groupWalks } from '../src/walk-groups.js'
import { frontEdge, frontWing, entryDoors } from '../src/block-b-layout.js'
import { blockDLocal } from '../src/block-d-layout.js'
import { boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel } from '../src/hostel-layouts.js'
import { examinationCell } from '../src/library-layout.js'
import { getRoute, places, placeById } from '../src/places.js'
import { gymLayout } from '../src/service-buildings.js'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
import { createBlockBInteriorWorld } from '../src/interior-world.js'
import { createWalkingView } from '../src/walking.js'
import { indoorStops, planIndoorStop } from '../src/indoor-stops.js'
import { planWalkPath } from '../src/walk-navigation.js'
import { campusWalkSpace } from '../scripts/campus-walk-space.mjs'

const space = campusWalkSpace()

function campusWalker(t) {
  globalThis.document = new EventTarget()
  globalThis.window = new EventTarget()
  const walker = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
    createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus: text => assert.fail(text),
  })
  t.after(() => { walker.dispose(); delete globalThis.window; delete globalThis.document })
  return walker
}

test('student groups traverse their actual footpaths in both directions without catching a paving edge', t => {
  const walker = campusWalker(t)
  assert.ok(walker.start(placeById.get('gate').entrance, 0, 0))
  for (const [name, index, inset, count] of groupWalks) {
    const points = campusPaths.find(path => path.name === name).points
    const a = points[index], end = points[index + 1]
    const length = Math.hypot(end[0] - a[0], end[1] - a[1])
    const start = a.map((v, axis) => v + (end[axis] - v) * inset / length)
    const members = Array.from({ length: count }, () => ({}))
    const group = createWalkingGroup(members, start, end)
    const distance = ([x, z]) => Math.hypot(members[0].x - x, members[0].z - z)
    let reachedEnd = false, returned = false
    for (let i = 0; i < (length * 2 + 8) * 10 && !returned; i++) {
      group.update(.1, [], walker.actorCanStand)
      if (distance(end) < 3) reachedEnd = true
      if (reachedEnd && distance(start) < 3) returned = true
    }
    assert.ok(returned, name + ' segment ' + index)
  }
})

test('the automatic walker reaches both Block B triggers from Gate 1 via real campus paths', t => {
  const walker = campusWalker(t)
  const world = createBlockBInteriorWorld(), origin = placeById.get('gate').entrance
  for (const { id, exterior: { exitSpawn, triggerCenter } } of getBlockBPortals()) {
    const route = planWalkPath(origin, { point: exitSpawn }, (to, from) => space.traverse(from ?? origin, to) !== null)
    assert.ok(route)
    assert.equal(space.isStepFree(exitSpawn, triggerCenter), false)
    assert.equal(space.isStepFree(triggerCenter, exitSpawn), false)
    assert.ok(walker.startView({ ...space.spawn(origin, 1), heading: 0, pitch: 0, zoom: 4 }))
    assert.ok(walker.followPath([...route.points, triggerCenter]))
    for (let i = 0; i < 5000 && walker.autoWalking && !world.checkExteriorEntry(walker.pose); i++) walker.update(1 / 30, [])
    assert.equal(world.checkExteriorEntry(walker.pose)?.id, id)
  }
})

function follow(points, position = space.spawn(points[0], 0)) {
  assert.ok(position, `Cannot start walking at ${points[0].join(', ')}`)
  for (const [x, z] of points.slice(1)) {
    const frames = Math.ceil(Math.hypot(position.x - x, position.z - z) / .065) + 70
    for (let frame = 0; frame < frames; frame++) {
      const dx = x - position.x, dz = z - position.z, remaining = Math.hypot(dx, dz)
      if (remaining < .03) break
      const scale = Math.min(1, .065 / remaining)
      space.advance(position, dx * scale, dz * scale, 1 / 60, false)
    }
    assert.ok(Math.hypot(position.x - x, position.z - z) <= .12,
      `Path to ${x}, ${z} stopped at ${position.x.toFixed(2)}, ${position.z.toFixed(2)}`)
  }
  return position
}

function localPoints(id, points) {
  const {x, z, rotation} = placeById.get(id)
  const c = Math.cos(rotation), s = Math.sin(rotation)
  return points.map(([u, v]) => [x + c * u + s * v, z - s * u + c * v])
}

for (const place of places.filter(p => p.id !== 'gate')) {
  test(`Can walk from Gate 1 to ${place.name} and back`, () => {
    const route = getRoute('gate', place.id)
    const returnRoute = getRoute(place.id, 'gate')
    assert.ok(route && returnRoute)
    follow(route.points)
    follow(returnRoute.points)
  })
}

for (const id of ['laundry', 'boys-hostel-south', 'boys-hostel-north']) {
  test(`Stairs-free directions reach the ${id} approach`, () => {
    const stepFreeEdge = (a, b) => space.isStepFree(a, b) && space.isStepFree(b, a)
    assert.ok(getRoute('gate', id, { stairsFree: true, stepFreeEdge }))
  })
}

const throughDoors = [
  ['library', 'Central Library lobby, portrait gallery and reading room', [[21.75, 30], [21.75, 22], [22.1, 16], [22.1, 1], [19, 1], [9.5, 1]]],
  ['library', 'Central Auditorium seats', [[-3.5, 30], [-3.5, 17.87], [-4.6, 17.87], [-4.6, 10.8]]],
  ['library', 'Examination Cell entrance lobby', [examinationCell.entrance, [examinationCell.x, examinationCell.z - 1.9]]],
  ['opd', 'OPD lobby and atrium', [[-7.6, -25], [-7.6, -16.5], [0, -16.5], [0, -7]]],
  ['cafeteria', 'Central Canteen from its north gate', [[0, -26.75], [0, -20], [0, -16]]],
  ['cafeteria', 'Central Canteen from the Block D side', [[13.7, -6], [8, -6], [6, -6]]],
  ['barrel-hall', 'the barrel-roof hall', [[16.25, 4], [13, 4], [0, 4]]],
  ...entryDoors.map((door, index) => ['block-b', `Block B palm courtyard from the ${index ? 'east' : 'west'} stair`,
    [[frontWing.x + door, frontEdge + 1.35], [frontWing.x + door, frontEdge - 11.5]]]),
  ['block-d', 'Block D courtyard', [[0, 29.45], [0, 7.2]].map(([x, z]) => blockDLocal(x, z))],
  ['block-e', 'Block E courtyard', [[39.05, 0], [7.4, 0]]],
  ['block-f', 'Block F courtyard', [[.4, 22], [.4, 3.3]]],
  ['block-n', 'Medical Academic Block N entrance lobby', [[0, -15.35], [0, -8.1]]],
  ['admin-block', 'the Administration Block avenue entrance', [[0, -24.65], [0, -17.85]]],
  ['hospital', 'Integral Hospital public entrance lobby', [[-19.5, 33.15], [-19.5, 25.8]]],
  ['medical', 'the Medical Block entrance lobby', [[-2.4, 15.65], [-2.4, 10.1]]],
  ['gym', 'University Gymnasium training floor', [[gymLayout.entryX, 7.1], [gymLayout.entryX, -.4], [-1.4, -.4]]],
  ['girls-hostel', 'Girls Hostel entrance lobby', [[0, girlsHostel.entrance[1] + 5], [0, girlsHostel.entrance[1] - 3]]],
]
for (const [id, name, points] of throughDoors) {
  test(`Can walk inside ${name} and back out`, () => {
    const waypoints = localPoints(id, points)
    const inside = follow(waypoints)
    follow([...waypoints].reverse(), inside)
  })
}

for (const [id, layout] of [['boys-hostel-south', boysHostelSouth], ['boys-hostel-north', boysHostelNorth],
  ['boys-hall-4', boysHall4], ['girls-old-hostel', girlsOldHostel]]) {
  test(`Can walk into and out of the ${id} entrance porch`, () => {
    const [x, z] = layout.entrance
    const points = [placeById.get(id).entrance, ...localPoints(id, [[x, z + 1.6]])]
    const inside = follow(points)
    follow([...points].reverse(), inside)
  })
}

test('all searchable campus interiors connect to Gate 1 and to each other at the longest frame interval', t => {
  const walker = campusWalker(t)
  const gate = { code: 'gate', point: placeById.get('gate').entrance }
  const stations = [...indoorStops, gate]
  assert.equal(new Set(stations.map(s => s.code)).size, 19)
  for (const from of stations) for (const to of stations) {
    const label = from.code + ' to ' + to.code
    assert.ok(walker.start(from.point, 0, 0), label)
    const plan = planIndoorStop(walker, to)
    assert.ok(plan, label)
    let arrivals = 0
    assert.ok(walker.followPath(plan.points, { endHeight: plan.endHeight, arrivalRadius: .6, onArrive: () => arrivals++ }), label)
    for (let i = 0; i < 4000 && walker.autoWalking; i++) walker.update(.24, [])
    assert.equal(arrivals, 1, label)
    assert.ok(Math.abs(walker.pose.y - plan.endHeight) <= .15, label + ' floor')
    assert.ok(Math.hypot(walker.pose.x - to.point[0], walker.pose.z - to.point[1]) <= .36, label)
  }
})

test('stairs-free search checks the final indoor leg as well as campus paths', t => {
  const walker = campusWalker(t)
  const gate = placeById.get('gate').entrance
  const free = new Set(['opd-lobby', 'opd-atrium', 'canteen-north', 'canteen-east',
    'medical-lobby', 'gym-floor'])
  assert.ok(walker.start(gate, 0, 0))
  for (const stop of indoorStops) {
    const plan = planIndoorStop(walker, stop, true)
    assert.equal(!!plan, free.has(stop.code), stop.code)
    if (!plan) continue
    for (let i = 1; i < plan.points.length; i++) {
      assert.ok(space.isStepFree(plan.points[i - 1], plan.points[i]), stop.code + ' leg ' + i)
    }
  }
})

for (const code of ['exam-lobby', 'hospital-lobby']) {
  test(code + ' rejects low entrance steps in both directions without blocking the lobby floor', t => {
    const walker = campusWalker(t)
    const room = indoorStops.find(stop => stop.code === code)
    const gate = { point: placeById.get('gate').entrance }
    const options = { stairsFree: true, stepFreeEdge: walker.stepFreeEdge }
    assert.equal(getRoute('gate', room.placeId, options), null)
    for (const [from, to] of [[gate, room], [room, gate]]) {
      assert.ok(walker.start(from.point, 0, 0))
      assert.ok(planIndoorStop(walker, to))
      assert.equal(planIndoorStop(walker, to, true), null)
    }
    const [x, z] = room.point
    assert.ok(walker.start([x + .4, z], 0, 0))
    assert.ok(planIndoorStop(walker, room, true))
  })
}
