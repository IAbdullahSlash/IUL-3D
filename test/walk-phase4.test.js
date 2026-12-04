import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { siteOutline } from '../src/campus-site.js'
import { assembleCampus } from '../src/campus-model.js'
import { modelParts } from '../src/model-kit.js'
import { getRoute, getRouteFromPoint, getRouteToPoint, placeById, routingGraph } from '../src/places.js'
import { validateRoutingGraph } from '../src/routing/validate.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
import { createPathFollower, findApproachPoint, planWalkPath } from '../src/walk-navigation.js'
import { seatFromAnchor, seatHeading, seatsNear, sitPose } from '../src/walk-seats.js'
import { createWalkSession } from '../src/walk-session.js'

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

// Drives a walker with the follower at walking pace, as walking.js does.
function walk(points, stopShort = .35) {
  const follower = createPathFollower(points, { stopShort })
  const walker = space.spawn(points[0], 1)
  for (let frame = 0; frame < 60 * 600 && !follower.done; frame++) {
    const steer = follower.step(walker)
    if (follower.done) break
    const dx = steer.x - walker.x, dz = steer.z - walker.z, gap = Math.hypot(dx, dz) || 1, step = 2.75 * steer.speed / 60
    space.advance(walker, dx / gap * step, dz / gap * step, 1 / 60, false)
  }
  return { walker, done: follower.done }
}

test('reachability is a straight swept walk: sliding round an obstacle does not count', () => {
  // The old probe slid along the Canteen steps and said yes; a walker steering
  // straight there gets stuck.
  const canteen = placeById.get('cafeteria').entrance
  assert.equal(canReach([-33.991, 53.871], canteen), false)
  // A clear stretch of the Library walk is reachable.
  assert.equal(canReach([-29.3, -11.4], [-34.2, -1.5]), true)
})

test('every automatic path join is walkable, not through a wall', () => {
  assert.ok(routingGraph.snaps.length > 0)
  const report = validateRoutingGraph(routingGraph, { canTraverse: (a, b) => canReach(b, a) })
  assert.deepEqual(report.blockedSnaps, [])
})

test('the follower walks a campus route from Gate 1 to the Central Library', () => {
  const route = getRoute('gate', 'library')
  const { walker, done } = walk(route.points)
  assert.ok(done, 'arrives')
  const [ex, ez] = route.points.at(-1)
  assert.ok(Math.hypot(walker.x - ex, walker.z - ez) < .6)
})

test('the follower walks every route from Gate 1 to its destination entrance', () => {
  // Sharp corners and the slow final approach meet thin trim the coarse
  // reachability probe can skip, so walk each route as the walker would.
  const stalled = []
  for (const id of placeById.keys()) {
    if (id === 'gate') continue
    const route = getRoute('gate', id)
    if (!walk(route.points).done) stalled.push(id)
  }
  assert.deepEqual(stalled, [])
})

test('the follower crosses the planted strip between the drives at both paved crossings', () => {
  for (const [a, b] of [['medical', 'opd'], ['opd', 'medical'], ['block-n', 'laundry'], ['laundry', 'block-n'], ['block-n', 'gym']]) {
    const route = getRoute(a, b)
    assert.ok(walk(route.points).done, `${a} to ${b}`)
  }
})

test('routes from a point pick the best journey among nearby joins and cost the same both ways', () => {
  // Joins that compete lie within a few metres of the nearest reachable one; long
  // shortcuts between buildings wait for authored connectors (docs/route-fix-plan.md).
  const there = placeById.get('girls-hostel').entrance, back = placeById.get('boys-hall-4').entrance
  const go = getRouteToPoint(there, back, (p, f) => canReach(p, f ?? there))
  const ret = getRouteToPoint(back, there, (p, f) => canReach(p, f ?? back))
  assert.ok(go && ret && Math.abs(go.distance - ret.distance) <= 1, `${go?.distance} vs ${ret?.distance}`)
  for (const [a, b] of [['gate', 'library'], ['cafeteria', 'block-f'], ['medical', 'opd']]) {
    const start = placeById.get(a).entrance
    const fromPoint = getRouteFromPoint(start, b, (p, f) => canReach(p, f ?? start))
    assert.ok(fromPoint && fromPoint.distance <= getRoute(a, b).distance + 1, `${a} to ${b}`)
  }
})

test('stairs-free routes to a point check every connector, partial edge and shortcut', () => {
  // Nothing step-free anywhere: no route at all, not a shortcut along a path.
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .5
  const origin = [-170.038, -19.86]
  assert.equal(getRouteToPoint(origin, [-156.351, -12.272], (p, f) => near(p, f ?? origin), 72,
    { stairsFree: true, stepFreeEdge: () => false }), null)
  assert.equal(getRouteToPoint(origin, [origin[0] + 1.5, origin[1]], (p, f) => near(p, f ?? origin), 72,
    { stairsFree: true, stepFreeEdge: () => false }), null, 'the short direct hop is checked too')
  // A real case: the last stretch of the Girls Old Hostel approach is not step-free.
  const start = [207.1986, -59.9757], target = [226.986, -59.757]
  const stepFree = (a, b) => space.isStepFree(a, b) && space.isStepFree(b, a)
  const route = getRouteToPoint(start, target, (p, f) => space.isStepFree(f ?? start, p), 72, { stairsFree: true, stepFreeEdge: stepFree })
  if (route) for (let i = 1; i < route.points.length; i++)
    assert.ok(space.isStepFree(route.points[i - 1], route.points[i]), `leg ${i} is step-free`)
})

test('routes reach arbitrary points, and points on one path walk straight along it', () => {
  const library = placeById.get('library').entrance, canteen = placeById.get('cafeteria').entrance
  const route = getRouteToPoint(canteen, [library[0] - 1, library[1] + 3], (p, from) => canReach(p, from ?? canteen))
  assert.ok(route && route.points.length > 2, 'joins the graph at both ends')
  assert.ok(walk(route.points).done)
  const near = planWalkPath(library, { point: [library[0] - .5, library[1] + 1.5] }, (p, from) => canReach(p, from ?? library))
  assert.equal(near.points.length, 2, 'a short reachable hop is direct')
})

test('the follower slows for sharp corners and for the final approach', () => {
  const follower = createPathFollower([[0, 0], [10, 0], [10, 10]])
  const straight = follower.step({ x: 1, z: 0 })
  assert.equal(straight.speed, 1)
  assert.ok(Math.abs(straight.z) < 1e-9 && straight.x > 2 && straight.x <= 2.61, 'looks 1.6 m ahead')
  const corner = follower.step({ x: 8.5, z: 0 })
  assert.ok(corner.speed < .6, 'slows before a right angle')
  assert.ok(corner.x <= 10, 'never aims past the corner by more than its slack')
  const late = follower.step({ x: 10, z: 9 })
  assert.ok(late.speed < .5)
  follower.step({ x: 10, z: 9.8 })
  assert.equal(follower.done, true)
})

test('progress counts along the route, even where a detour leads away from the end', () => {
  // A U-shaped route: the middle leg walks away from the destination.
  const follower = createPathFollower([[0, 0], [0, 10], [5, 10], [5, 0]])
  const early = follower.step({ x: 0, z: 2 }), later = follower.step({ x: 0, z: 8 })
  assert.ok(later.remaining > early.remaining, 'straight-line distance grows on this leg')
  assert.ok(later.progress > early.progress, 'but moving along the route is progress')
  const turn = follower.step({ x: 3, z: 10 })
  assert.ok(turn.progress > later.progress && Math.abs(turn.progress - 13) < .01)
})

test('an approach point stops two metres short on the walker\'s side', () => {
  const snap = ([x, z]) => ({ x, y: 0, z })
  const spot = findApproachPoint([0, 0], [10, 0], snap, 2)
  assert.deepEqual([spot.x, spot.z], [2, 0])
  const blocked = findApproachPoint([0, 0], [10, 0], ([x, z]) => (x > 1 ? null : { x, y: 0, z }), 2)
  assert.ok(blocked && Math.abs(Math.hypot(blocked.x, blocked.z) - 2) < 1e-9, 'tries another side')
})

test('campus benches register seats with a clear approach and a way to stand up', () => {
  const seats = parts.anchors.filter((anchor) => anchor.kind === 'seat').map((anchor, i) => seatFromAnchor(anchor, i))
  assert.ok(seats.length >= 2, `${seats.length} seats`)
  const lawn = placeById.get('garden')
  const lawnSeats = seatsNear({ x: lawn.x, z: lawn.z }, seats, 40)
  assert.ok(lawnSeats.length >= 2, 'the Campus Lawn benches are sittable')
  for (const seat of lawnSeats) {
    const ground = space.spawn(seat.approach, .3)
    assert.ok(ground, `seat ${seat.id} can be approached`)
    assert.ok(seat.exits.some(([x, z]) => space.clear(x, ground.y, z)), `seat ${seat.id} has a clear exit`)
  }
})

test('a seated walker looks the way the bench faces and blends in and out', () => {
  const seat = seatFromAnchor({ x: 0, y: .6, z: 0, yaw: Math.PI / 2 }, 's')
  assert.ok(seat.approach[0] > .7, 'the approach is in front')
  const heading = seatHeading(seat)
  assert.ok(Math.abs(Math.sin(heading) - 1) < 1e-9 && Math.abs(-Math.cos(heading)) < 1e-9, 'walker forward matches the facing')
  assert.equal(sitPose({ phase: 'sitting', t: 0 }), 0)
  assert.equal(sitPose({ phase: 'seated', t: .3 }), 1)
  assert.equal(sitPose({ phase: 'standing', t: 1 }), 0)
})

test('seated, conversation and preview states hand the camera over cleanly', () => {
  const session = createWalkSession()
  session.transition('arriving')
  assert.ok(session.transition('seated'))
  assert.equal(session.owner, 'walk')
  assert.ok(session.transition('previewing'))
  assert.equal(session.owner, 'flight')
  assert.equal(session.transition('conversation'), false, 'no conversation from the air')
  assert.ok(session.transition('exploring'))
  assert.ok(session.transition('conversation'))
  assert.equal(session.transition('replaying'), false)
})
