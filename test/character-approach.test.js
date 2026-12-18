import assert from 'node:assert/strict'
import test from 'node:test'
import { campusNpcs } from '../src/campus-npcs.js'
import { placeById } from '../src/places.js'
import { createNpcSimulation } from '../src/walk-npcs.js'
import { approachPoints, planWalkPath, routeToApproach } from '../src/walk-navigation.js'
import { createWalkingView } from '../src/walking.js'
import { campusWalkSpace } from '../scripts/campus-walk-space.mjs'

// Walking to a person from Find (scene.walkToNpc) on the real campus collision
// space, from all three gates, with and without stairs-free routing.
const space = campusWalkSpace()
globalThis.window ??= new EventTarget()
globalThis.document ??= new EventTarget()
const view = createWalkingView({
  host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
  createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
  onChange() {}, invalidate() {}, onAutoStatus() {},
})
const sim = createNpcSimulation(campusNpcs, { space, snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })

function attempt(npc, gate, stairsFree) {
  assert.ok(view.start(placeById.get(gate).entrance, 0, 3), gate)
  const pose = view.pose, from = [pose.x, pose.z]
  const canReach = (point, start) => stairsFree ? view.isStepFree(start ?? from, point, !start) : view.canReach(point, start)
  const options = stairsFree ? { stairsFree: true, stepFreeEdge: (a, b) => view.stepFreeEdge(a, b) } : undefined
  const plan = point => planWalkPath(from, { point }, canReach, options)
  const snap = point => view.findSpawn(point, 1)
  const spots = approachPoints([npc.x, npc.z], from, snap, 1.8)
  return { first: !!(spots[0] && plan([spots[0].x, spots[0].z])), any: routeToApproach([npc.x, npc.z], from, snap, plan, 1.8) }
}

test('Find reaches Kabir stairs-free from Gate 1 by another side when the nearest is cut off', () => {
  const { first, any } = attempt(sim.byId.get('kabir'), 'gate', true)
  assert.equal(first, false, 'the nearest side has no stairs-free route (the case this covers)')
  assert.ok(any, 'another side does')
  assert.ok(Math.hypot(any.spot.x - sim.byId.get('kabir').x, any.spot.z - sim.byId.get('kabir').z) < 2.9)
})

test('every character can be walked to from every gate, and stairs-free where any side allows it', () => {
  let ordinary = 0, firstOnly = 0, stairsFree = 0
  for (const npc of sim.npcs) for (const gate of ['gate', 'gate-2', 'gate-3']) {
    if (attempt(npc, gate, false).any) ordinary++
    const free = attempt(npc, gate, true)
    if (free.first) firstOnly++
    if (free.any) stairsFree++
  }
  assert.equal(ordinary, 33, 'ordinary walks to all 11 characters from 3 gates')
  // Baseline on 18 December 2026: 18 of 33 reached stairs-free by the nearest
  // side alone; trying other sides must never do worse and should do better.
  assert.ok(stairsFree > firstOnly, `stairs-free: ${stairsFree} with other sides vs ${firstOnly} nearest only`)
  console.log(`stairs-free walks to characters: ${stairsFree} of 33 (nearest side alone: ${firstOnly})`)
})

test('a guide who cannot step straight onto the route joins it by a short path', async () => {
  const { getRouteFromPoint } = await import('../src/places.js')
  // Reproduction from the Codex review: 1.6 m west of Faizan's first stop.
  const cast = createNpcSimulation(campusNpcs, { space, snap: p => space.spawn(p, 3) })
  const faizan = cast.byId.get('faizan')
  assert.ok(view.start([faizan.x - 1.6, faizan.z], Math.PI / 2, 0))
  const canReach = (to, from) => view.canReach(to, from)
  const route = getRouteFromPoint([view.pose.x, view.pose.z], 'library', canReach)
  assert.ok(route)
  assert.equal(cast.startGuide('faizan', [...route.points], 'library', canReach), null, 'no straight join (the case this covers)')
  const join = (from, to) => planWalkPath(from, { point: to }, (target, start) => canReach(target, start ?? from))?.points
  assert.equal(cast.startGuide('faizan', [...route.points], 'library', canReach, join), faizan)
  // The join is everything before the route resumes at its second point.
  const path = faizan.escort.path, joinLegs = path.length - (route.points.length - 2)
  assert.ok(joinLegs >= 2)
  for (let i = 1; i < joinLegs; i++) assert.ok(canReach(path[i], path[i - 1]), `leg ${i} of the join is walkable`)
})

test('a side already tried on this walk is not chosen again', () => {
  const snap = ([x, z]) => ({ x, y: 0, z })
  const plan = point => ({ points: [[10, 0], point] })
  const first = routeToApproach([0, 0], [10, 0], snap, plan, 2)
  const second = routeToApproach([0, 0], [10, 0], snap, plan, 2, [[first.spot.x, first.spot.z]])
  assert.ok(Math.hypot(first.spot.x - second.spot.x, first.spot.z - second.spot.z) > 1, 'another side')
})

test('a route back through a place where an earlier attempt stalled is not offered', () => {
  const snap = ([x, z]) => ({ x, y: 0, z })
  // Every route to the person passes the stall point at (5, 0) except via (0, 5).
  const plan = point => point[1] > 1 ? { points: [[10, 0], [10, 5], point] } : { points: [[10, 0], [5, 0], point] }
  const route = routeToApproach([0, 0], [10, 0], snap, plan, 2, [], [[5, 0]])
  assert.ok(route && route.spot.z > 1, 'the route avoiding the stall')
  assert.equal(routeToApproach([0, 0], [10, 0], snap, () => ({ points: [[10, 0], [5, 0], [2, 0]] }), 2, [], [[5, 0]]), null)
})

test('a guide overtaken by more than six metres catches up instead of giving up', () => {
  // Reproduction from the Codex review: Rohan leading toward the canteen, the visitor 6.1 m ahead.
  const cast = createNpcSimulation(campusNpcs, { space, snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })
  const rohan = cast.byId.get('rohan')
  const from = [-12.519, 64.82], to = [-33.991, 53.871]
  Object.assign(rohan, space.spawn(from, 0))
  assert.ok(cast.startGuide('rohan', [from, to], 'cafeteria'))
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const visitor = { ...space.spawn([from[0] + (to[0] - from[0]) * 6.1 / length, from[1] + (to[1] - from[1]) * 6.1 / length], 0), heading: 0 }
  // Before the fix he waited where he was for a visitor already ahead, then gave
  // up after a minute. Now he walks on and catches up. (Once past a visitor who
  // stands still, waiting for them is the normal rule.)
  let caughtUp = false
  for (let i = 0; i < 300 && !caughtUp; i++) {
    cast.update(.1, visitor)
    caughtUp = Math.hypot(visitor.x - rohan.x, visitor.z - rohan.z) < 3
  }
  assert.ok(caughtUp, 'caught up within 30 s')
  assert.deepEqual(cast.drainEvents().map(e => e.type), [], 'no give-up before catching up')
})
