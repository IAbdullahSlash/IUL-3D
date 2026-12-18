import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { createActors } from '../src/actors.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { campusPaths } from '../src/campus-site.js'
import { places } from '../src/places.js'
import { createNpcSimulation } from '../src/walk-npcs.js'
import { overlapsWalker } from '../src/walk-traffic.js'
import { campusWalkSpace } from '../scripts/campus-walk-space.mjs'

const space = campusWalkSpace()
const sim = createNpcSimulation(campusNpcs, { space, snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })

test('no character stop overlaps a parked bike, car or auto', () => {
  const actors = createActors(new Scene(), { places, paths: campusPaths })
  try {
    const clashes = []
    for (const npc of sim.npcs) npc.anchors.forEach(([x, y, z], stop) => {
      for (const body of actors.obstaclesNear({ x, y, z })) {
        if (!body.halfLength && !body.dx && !body.dz) continue // people, not vehicles
        if (overlapsWalker(body, { x, z, radius: npc.radius })) clashes.push(`${npc.id} stop ${stop} at ${x.toFixed(2)}, ${z.toFixed(2)}`)
      }
    })
    assert.deepEqual(clashes, [])
  } finally {
    actors.dispose()
  }
})

test('Zoya and Imran still face each other on level ground at talking distance', () => {
  const [zoya, imran] = ['zoya', 'imran'].map(id => sim.byId.get(id))
  const [a, b] = [zoya.anchors[0], imran.anchors[0]]
  const gap = Math.hypot(a[0] - b[0], a[2] - b[2])
  assert.ok(gap > .9 && gap < 1.6, `talking distance ${gap.toFixed(2)} m`)
  assert.ok(Math.abs(a[1] - b[1]) < .05, 'same level')
  assert.notEqual(space.traverse([a[0], a[2]], [b[0], b[2]], a[1]), null, 'nothing between them')
})

test('moving bikes and students never overlap a named character', async () => {
  const { createWalkingView } = await import('../src/walking.js')
  globalThis.window ??= new EventTarget()
  globalThis.document ??= new EventTarget()
  const view = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
    createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus() {},
  })
  const failures = []
  // Reproductions from the Codex review: beside Meera, and beside Farhan.
  for (const [id, ticks] of [['meera', 120], ['farhan', 900]]) {
    const actors = createActors(new Scene(), { places, paths: campusPaths })
    const cast = createNpcSimulation(campusNpcs, { space, seed: 7, trafficNear: p => actors.obstaclesNear(p), snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })
    const [x, , z] = cast.byId.get(id).anchors[0]
    assert.ok(view.start([x, z + 1.6], 0, 1), 'visitor beside ' + id)
    const walker = view.pose
    try {
      for (let tick = 0; tick < ticks; tick++) {
        actors.update(.1, walker, view.actorCanStand, cast.escort, cast.npcs)
        cast.update(.1, walker, { hour: 12 })
        for (const npc of cast.npcs) for (const body of actors.obstaclesNear(npc)) {
          if (Math.abs((body.base ?? npc.y) - npc.y) > 1.5) continue
          if (overlapsWalker(body, { x: npc.x, z: npc.z, radius: npc.radius }, -.02)) failures.push(`${id} run, tick ${tick}: ${npc.id}`)
        }
      }
    } finally {
      actors.dispose()
    }
  }
  assert.deepEqual([...new Set(failures)].slice(0, 5), [])
})

test('a character waiting for a braking bike gets past it, with no overlap', async () => {
  // Reproduction from the Codex review: beside Meera for 90 s, where a bike
  // braking for her and Meera waiting for the bike could hold each other up.
  const { createWalkingView } = await import('../src/walking.js')
  globalThis.window ??= new EventTarget()
  globalThis.document ??= new EventTarget()
  const view = createWalkingView({
    host: new EventTarget(), canvas: new EventTarget(), reducedMotion: { matches: true },
    createSpace: () => space, createAvatar: () => ({ update() {}, dispose() {} }),
    onChange() {}, invalidate() {}, onAutoStatus() {},
  })
  for (const dt of [.1, 1 / 60]) {
    const actors = createActors(new Scene(), { places, paths: campusPaths })
    const cast = createNpcSimulation(campusNpcs, { space, seed: 7, trafficNear: p => actors.obstaclesNear(p), snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })
    const meera = cast.byId.get('meera')
    const [x, , z] = meera.anchors[0]
    assert.ok(view.start([x, z + 1.6], 0, 1))
    let still = 0, longest = 0, last = { x: meera.x, z: meera.z }
    try {
      for (let t = 0; t < 90; t += dt) {
        actors.update(dt, view.pose, view.actorCanStand, cast.escort, cast.npcs)
        cast.update(dt, view.pose, { hour: 12 })
        const moved = Math.hypot(meera.x - last.x, meera.z - last.z) > 1e-4
        still = meera.state === 'walk' && !moved ? still + dt : 0
        longest = Math.max(longest, still)
        last = { x: meera.x, z: meera.z }
        for (const body of actors.obstaclesNear(meera))
          assert.ok(!overlapsWalker(body, { x: meera.x, z: meera.z, radius: meera.radius }, -.02), `overlap at ${t.toFixed(1)} s`)
      }
    } finally {
      actors.dispose()
    }
    assert.ok(longest < 8, `Meera held up for ${longest.toFixed(1)} s at ${Math.round(1 / dt)} Hz`)
  }
})

test('traffic keeps clear of named characters while the visitor is upstairs', async () => {
  // Reproduction from the Codex review: the same runs with the visitor 4 m up.
  const failures = []
  for (const [id, ticks] of [['meera', 120], ['farhan', 900]]) {
    const actors = createActors(new Scene(), { places, paths: campusPaths })
    const cast = createNpcSimulation(campusNpcs, { space, seed: 7, trafficNear: p => actors.obstaclesNear(p), snap: p => space.spawn(p, 3), groundAt: (x, z, y) => space.supportAt(x, z, y)?.y })
    const [x, , z] = cast.byId.get(id).anchors[0]
    const upstairs = { x, y: 4, z: z + 1.6, heading: 0, radius: .28 }
    const canStand = () => true
    try {
      for (let tick = 0; tick < ticks; tick++) {
        actors.update(.1, upstairs, canStand, cast.escort, cast.npcs)
        cast.update(.1, upstairs, { hour: 12 })
        for (const npc of cast.npcs) for (const body of actors.obstaclesNear(npc)) {
          if (Math.abs((body.base ?? npc.y) - npc.y) > 1.5) continue
          if (overlapsWalker(body, { x: npc.x, z: npc.z, radius: npc.radius }, -.02)) failures.push(`${id} run, tick ${tick}: ${npc.id}`)
        }
      }
    } finally {
      actors.dispose()
    }
  }
  assert.deepEqual([...new Set(failures)].slice(0, 5), [])
})

test('a walking group keeps clear of a character while the visitor is upstairs', () => {
  // Reproduction from the Codex review: seed 7, a character at the group's lane, the visitor 8 m east and 4 m up.
  const actors = createActors(new Scene(), { places, paths: campusPaths })
  const person = { x: -50.479519, y: space.spawn([-50.479519, 17.554822], 0).y, z: 17.554822, radius: .3 }
  const upstairs = { x: person.x + 8, y: 4, z: person.z, radius: .28, heading: 0 }
  let closest = Infinity
  try {
    for (let tick = 0; tick < 300; tick++) {
      actors.update(.1, upstairs, () => true, null, [person])
      for (const body of actors.obstaclesNear(person)) if (!body.dx && !body.dz)
        closest = Math.min(closest, Math.hypot(body.x - person.x, body.z - person.z) - body.radius - person.radius)
    }
  } finally {
    actors.dispose()
  }
  assert.ok(closest > -.02, `closest clearance ${closest.toFixed(3)} m`)
})
