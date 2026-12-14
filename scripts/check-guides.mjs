// Continuous, headless walks over the real collision mesh. In the app the
// visitor steers while a guide leads. Here the path follower supplies a
// repeatable visitor so the same traffic patterns can be tested every run.
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createActors } from '../src/actors.js'
import { dialogues } from '../src/campus-dialogue.js'
import { assembleCampus } from '../src/campus-model.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { campusPaths, siteOutline } from '../src/campus-site.js'
import { modelParts } from '../src/model-kit.js'
import { createNavigationSession } from '../src/navigation-session.js'
import { getRouteFromPoint, places, placeById } from '../src/places.js'
import { createNpcSimulation } from '../src/walk-npcs.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
import { actorFootprint, overlapsWalker } from '../src/walk-traffic.js'
import { createWalkingView } from '../src/walking.js'

const parts = modelParts()
const grounds = assembleCampus(parts, new Scene())
const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape }, count: instances.length,
  getMatrixAt(index, out) { out.copy(instances[index][0]) },
}))
const space = walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()
globalThis.window = new EventTarget()
globalThis.document = new EventTarget()

const trips = campusNpcs.filter(n => n.guide).flatMap(({ id }) => {
  const offers = Object.values(dialogues[id]).flatMap(node => node.options.map(o => o.go)).filter(Boolean)
  return [...new Set(offers)].map(to => ({ id, to }))
})
assert.equal(trips.length, 17, 'Review the guide matrix when adding or removing destinations')

// Start within talking distance from ten repeatable angles. A doorway or
// wall may rule out an angle, so accept only a reachable position.
function meet(view, guide, seed) {
  const from = [guide.x, guide.z]
  for (let i = 0; i < 16; i++) {
    const angle = (seed * 7 + i) * Math.PI / 8
    const point = [guide.x + Math.sin(angle) * 1.6, guide.z + Math.cos(angle) * 1.6]
    if (space.traverse(from, point, guide.y) !== null && view.start(point, -angle, 0)) return point
  }
  assert.fail('No clear meeting point')
}

// Place one, three or five students in single file on the longest straight.
// Keep their centres exactly on the route to stress head-on collisions.
function queue(points, seed, count) {
  let length = 0, start, dx, dz
  for (let i = 1; i < points.length; i++) {
    const x = points[i][0] - points[i - 1][0], z = points[i][1] - points[i - 1][1]
    if (Math.hypot(x, z) <= length) continue
    length = Math.hypot(x, z)
    start = points[i - 1]
    dx = x / length
    dz = z / length
  }
  const middle = (.28 + (seed * 7 % 10) * .04) * length
  return Array.from({ length: count }, (_, i) => {
    const station = middle + (i - (count - 1) / 2) * 1.1
    const pos = space.spawn([start[0] + dx * station, start[1] + dz * station], 0)
    assert.ok(pos, 'Queue needs clear ground')
    return { ...actorFootprint({ ...pos, radius: .3, halfLength: 0, yaw: 0 }), base: pos.y, top: pos.y + 1.8 }
  })
}

function run({ id, to }, seed, count) {
  const traffic = count ? null : createActors(new Scene(), { places, paths: campusPaths })
  const group = []
  const trafficNear = p => traffic ? traffic.obstaclesNear(p) : group
  const sim = createNpcSimulation(campusNpcs, {
    space, seed, trafficNear, snap: p => space.spawn(p, 3),
    groundAt: (x, z, y) => space.supportAt(x, z, y)?.y,
  })
  const guide = sim.byId.get(id)
  const view = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
    createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus: text => assert.fail(text),
  })
  const nearby = p => [...sim.obstaclesNear(p), ...trafficNear(p)]
  const overlaps = (mover, obstacles) => obstacles.some(body =>
    body.top > mover.y && body.base < mover.y + 1.69 && overlapsWalker(body, mover, -1e-5))
  try {
    const origin = meet(view, guide, seed)
    const canReach = (point, from) => view.canReach(point, from)
    const route = getRouteFromPoint(origin, to, canReach)
    assert.ok(route, 'No route')
    assert.ok(sim.startGuide(id, route.points, to, canReach), 'Guide could not join')
    if (count) group.push(...queue(route.points, seed, count))
    const nav = createNavigationSession(route, { name: to }, { canArrive: (_, end) => view.canReach(end) })
    let announcements = 0, arrivals = 0, guideArrivals = 0
    assert.ok(view.followPath(route.points, { onArrive: () => arrivals++ }))
    const dt = .1
    for (let time = 0; time < route.distance / 1.2 + 30; time += dt) {
      const obstacles = nearby(view.pose)
      assert.ok(!overlaps(view.pose, obstacles), 'Visitor overlapped traffic')
      view.update(dt, obstacles)
      traffic?.update(dt, view.pose, view.actorCanStand, sim.escort)
      sim.update(dt, view.pose, { hour: 12 })
      assert.ok(!overlaps(guide, nearby(guide)), 'Guide overlapped traffic')
      const state = nav.update(view.pose, time * 1000)
      if (state.announce && state.state === 'arrived') announcements++
      for (const event of sim.drainEvents()) {
        assert.notEqual(event.type, 'gave-up')
        if (event.type === 'arrived') guideArrivals++
      }
      if (!view.autoWalking && guideArrivals) break
    }
    assert.deepEqual({ arrivals, guideArrivals, announcements }, { arrivals: 1, guideArrivals: 1, announcements: 1 })
    assert.equal(nav.state, 'arrived')
  } finally {
    traffic?.dispose()
    view.dispose()
  }
}

const failures = []
let checked = 0
for (const trip of trips) {
  for (let seed = 1; seed <= 10; seed++) for (const count of [1, 3, 5, 0]) {
    try { run(trip, seed, count) }
    catch (error) {
      failures.push({ ...trip, seed, crowd: count || 'moving', error: error.message })
    }
    checked++
  }
  console.log(trip.id, '→', trip.to, checked, 'runs so far,', failures.length, 'failures')
}
if (failures.length) console.table(failures)
assert.equal(failures.length, 0, 'Every guide trip must finish with a single announcement')
console.log(checked, 'guide trips passed')
