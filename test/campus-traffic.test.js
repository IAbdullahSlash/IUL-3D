import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene } from 'three'
import { actorFootprint, bikePace, overlapsWalker, steerPastWalker } from '../src/walk-traffic.js'
import { createActors } from '../src/actors.js'
import { places } from '../src/places.js'
import { hospitalParking } from '../src/clinical-layouts.js'
import { busBay } from '../src/campus-amenities.js'

test('bikes brake before contact at three angles, wait in lane and restart smoothly', () => {
  for (const angle of [0, Math.PI / 4, -Math.PI / 2]) {
    const bike = { x: 0, z: 0, yaw: angle, radius: .33, halfLength: .75 }
    const walker = { x: 4 * Math.sin(angle), z: 4 * Math.cos(angle), radius: .28 }
    let speed = 1
    for (let i = 0; i < 240; i++) {
      const pace = bikePace(bike, walker, { x: 0, z: 0 }, 1 / 60)
      assert.ok(pace <= speed)
      speed = pace
      bike.x += 2.8 * pace / 60 * Math.sin(angle)
      bike.z += 2.8 * pace / 60 * Math.cos(angle)
      assert.equal(overlapsWalker(actorFootprint(bike), walker, .2), false)
    }
    assert.equal(speed, 0)
    const pace = bikePace(bike, { ...walker, x: 8, z: 8 }, { x: 0, z: 0 }, .1)
    assert.ok(pace > 0 && pace < .2)
  }
  const bike = { x: 0, z: 0, yaw: 0, radius: .33, halfLength: .75 }
  const crossing = { x: 1, z: 3, radius: .28 }
  assert.ok(bikePace(bike, crossing, { x: -2, z: 0 }, .05) < 1)
})

test('students pass a walker at three densities without switching sides or overlapping', () => {
  for (const density of [1, 2, 3]) for (let seed = 1; seed <= 10; seed++) {
    const walker = { x: (seed - 5) * .025, z: 0, radius: .28 }
    const crowd = Array.from({ length: density }, (_, i) => ({
      x: 0, z: -3 - i * 1.7, yaw: 0, radius: .3, halfLength: 0, side: 0,
    }))
    for (let frame = 0; frame < 360; frame++) {
      const moved = []
      for (const actor of crowd) {
        const previous = { x: actor.x, z: actor.z }
        actor.x = 0
        actor.z += .04
        steerPastWalker(actor, previous, walker, .033, () => true, moved)
        if (Math.abs(actor.x) > .1) {
          actor.side ||= Math.sign(actor.x)
          assert.equal(Math.sign(actor.x), actor.side)
        }
        const body = actorFootprint(actor)
        assert.ok(!overlapsWalker(body, walker))
        assert.ok(moved.every(peer => !overlapsWalker(body, peer)))
        moved.push(actor)
      }
    }
    assert.ok(crowd.every(actor => actor.z > 2))
  }
})

test('crossing claims let approaching pairs clear the path with no overlap or stale reservation', () => {
  const walker = { x: -2.5, z: 3, radius: .28 }
  for (const angle of [Math.PI, Math.PI / 2, -Math.PI / 2]) for (let seed = 1; seed <= 10; seed++) {
    const pair = [0, angle].map(yaw => {
      const station = -3 + (yaw ? (seed - 5) * .2 : 0)
      return { x: station * Math.sin(yaw), z: station * Math.cos(yaw), yaw, station, radius: .3, halfLength: 0 }
    })
    for (let i = 0; i < 200; i++) {
      const claims = []
      for (const actor of pair) {
        const previous = { x: actor.x, z: actor.z }
        actor.x = (actor.station + .04) * Math.sin(actor.yaw)
        actor.z = (actor.station + .04) * Math.cos(actor.yaw)
        if (steerPastWalker(actor, previous, walker, .033, () => true, claims, pair)) actor.station += .04
        claims.push(actor)
      }
      assert.ok(!overlapsWalker(actorFootprint(pair[0]), pair[1]))
    }
    assert.ok(pair.every(actor => actor.station > 2))
  }
})

test('a bike clears the crossing when a walker is already alongside it', () => {
  const bike = { x: 0, z: 0, yaw: 0, radius: .33, halfLength: .75 }
  const walker = { x: .65, z: .4, radius: .28 }
  assert.equal(bikePace(bike, walker, { x: 0, z: 0 }, .1), 1)
  const ahead = { ...walker, x: 0, z: 1.5 }
  assert.equal(bikePace(bike, ahead, { x: 0, z: 0 }, .1), 0)
})

test('opposing students take turns at a single-file door and rejoin their lanes afterwards', () => {
  const walker = { x: 3, z: 0, radius: .28 }
  const door = candidate => Math.abs(candidate.z) >= .85 || Math.abs(candidate.x) <= .15
  for (const hz of [10, 30, 60]) {
    const pair = [1, -1].map(dir => ({
      x: 0, z: -3 * dir, station: -3, dir, radius: .3, halfLength: 0, yaw: dir > 0 ? 0 : Math.PI,
    }))
    let waits = 0
    for (let i = 0; i < 10 * hz; i++) {
      const claims = []
      for (const actor of pair) {
        const previous = { x: actor.x, z: actor.z }
        actor.x = 0
        actor.z = actor.dir * (actor.station + 1 / hz)
        if (steerPastWalker(actor, previous, walker, 1 / hz, door, claims, pair)) actor.station += 1 / hz
        else waits++
        assert.ok(door(actor))
        assert.ok(Math.hypot(actor.x - previous.x, actor.z - previous.z) < 6 / hz)
        claims.push(actor)
      }
      assert.ok(!overlapsWalker(actorFootprint(pair[0]), pair[1]))
    }
    assert.ok(waits > 0)
    assert.ok(pair.every(actor => actor.station > 2.5 && Math.abs(actor.x) < .01), 'door still blocked at ' + hz + ' Hz')
  }
})

function wheelMatrices(traffic) {
  const wheels = traffic.children.find(mesh => mesh.geometry.type === 'CylinderGeometry')
  return Array.from({ length: wheels.count }, (_, i) => {
    const matrix = new Matrix4()
    wheels.getMatrixAt(i, matrix)
    return matrix.elements.slice()
  })
}

test('only motorcycles move inside the campus; parked cars stay', () => {
  const scene = new Scene()
  const actors = createActors(scene, {
    paths: [
      { kind: 'external', width: 12, points: [[-1000, 0], [-1000, 180]] },
      { kind: 'drive', width: 5, points: [[0, 0], [0, 180]] },
    ],
    places,
  })
  const traffic = scene.getObjectByName('Traffic')
  const before = wheelMatrices(traffic)
  actors.update(0.1)
  const after = wheelMatrices(traffic)
  let publicRoadWheels = 0, movingCampusWheels = 0, parkedCarWheels = 0
  after.forEach((m, i) => {
    const [x, , z] = m.slice(12, 15)
    const moved = Math.hypot(x - before[i][12], z - before[i][14]) > 1e-4
    const radius = Math.hypot(...m.slice(0, 3))
    if (x < -900) { publicRoadWheels++; return }
    if (moved) {
      movingCampusWheels++
      assert.ok(radius < 0.17, `moving car-sized wheel at ${x}, ${z}`)
    } else if (radius >= 0.17) parkedCarWheels++
  })
  assert.ok(publicRoadWheels > 0)
  assert.ok(movingCampusWheels > 0, 'moving bikes are present')
  assert.ok(parkedCarWheels > 0, 'parked cars are present')
  actors.dispose()
})

test('parked cars block the walker in walk mode', () => {
  const scene = new Scene()
  const actors = createActors(scene, { paths: [], places })
  const hospital = places.find(place => place.id === 'hospital')
  const c = Math.cos(hospital.rotation), s = Math.sin(hospital.rotation)
  const { x, z } = hospitalParking[0]
  const pose = { x: hospital.x + c * x + s * z, y: 0.24, z: hospital.z - s * x + c * z }
  const car = actors.obstaclesNear(pose).find(shape => shape.radius >= 0.9)
  assert.ok(car, 'a car-sized footprint is near the hospital forecourt bay')
  actors.dispose()
})

test('university buses wait beside Gate 3 and block the walker', () => {
  const scene = new Scene()
  const actors = createActors(scene, { paths: [], places })
  for (const { position: [x, z] } of busBay.slots) {
    const bus = actors.obstaclesNear({ x, y: 0.24, z }).find((shape) => shape.radius > 1.2)
    assert.ok(bus, `a bus footprint stands at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
  actors.dispose()
})
