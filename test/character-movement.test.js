import test from 'node:test'
import assert from 'node:assert/strict'
import { createWalkingView } from '../src/walking.js'
import { createWalkSpace } from '../src/walk-space.js'
import { actorFootprint, overlapsWalker } from '../src/walk-traffic.js'

const bounds = [[-15, -15], [15, -15], [15, 15], [-15, 15]]
const wall = { x: 0, z: 0, hw: 2, hd: .12, c: 1, s: 0, base: -.2, top: 2.5 }
const doorway = (half = .55) => [-1, 1].map(side => ({ ...wall, x: side * (wall.hw + half) }))
const event = (target, type, data) => target.dispatchEvent(Object.assign(new Event(type), data))

// Use real inputs, camera, integration and collisions without a renderer.
function walker(t, { point = [0, 5], boxes = [], obstacles = [], hz = 60, reduced = false } = {}) {
  globalThis.document = new EventTarget()
  globalThis.window = new EventTarget()
  const host = new EventTarget(), canvas = new EventTarget()
  host.focus = canvas.setPointerCapture = () => {}
  canvas.hasPointerCapture = () => false
  let sample
  const messages = []
  const view = createWalkingView({
    host, canvas, reducedMotion: { matches: reduced },
    createSpace: () => createWalkSpace(bounds, boxes),
    createAvatar: () => ({ update() {}, dispose() {} }),
    onAutoStatus: text => messages.push(text), onMotion: report => { sample = report }, onChange() {}, invalidate() {},
  })
  t.after(() => { view.dispose(); delete globalThis.window; delete globalThis.document })
  assert.ok(view.start(point, 0, 0))
  return {
    view, canvas, messages,
    down: code => event(host, 'keydown', { code }),
    up: code => event(window, 'keyup', { code }),
    step(count = 1) {
      for (let i = 0; i < count; i++) view.update(1 / hz, obstacles)
      return sample
    },
  }
}

for (const hz of [30, 60, 120]) {
  test('walking, reversing and braking stay responsive at ' + hz + ' Hz', t => {
    const { view, down, up, step } = walker(t, { hz })
    down('KeyW')
    assert.ok(step(hz / 5).travelled * hz >= 2.75 * .9)
    step(hz / 2)
    const before = view.pose.z
    up('KeyW')
    down('KeyS')
    step(Math.floor(hz * .15))
    assert.ok(view.pose.z > before, 'already travelling the opposite way')
    down('KeyA')
    assert.ok(step(hz / 2).travelled * hz <= 2.751, 'diagonals respect the speed limit')
    const start = view.pose
    up('KeyS')
    up('KeyA')
    step(hz)
    assert.ok(Math.hypot(view.pose.x - start.x, view.pose.z - start.z) <= .2)
  })
}

test('a still conversation can rest under reduced motion and moving wakes it up', t => {
  const { view, step, down } = walker(t, { reduced: true })
  view.faceToward({ x: 2, z: 1 })
  step(60)
  assert.equal(view.moving, false)
  assert.equal(view.pose.heading, 0)
  view.faceToward(null)
  down('KeyW')
  assert.ok(view.moving)
  assert.ok(step(10).travelled > 0)
})

test('precision overrides jog and can be remapped', t => {
  const { view, down, up, step } = walker(t)
  view.configure({ precision: 'KeyZ', distance: 4.9, lookSpeed: 1, walkPace: 1 })
  down('KeyW')
  down('ShiftLeft')
  down('KeyZ')
  const slow = step(60)
  assert.equal(slow.action, 'precision')
  assert.ok(Math.abs(slow.travelled * 60 - 1.1) < .01)
  up('KeyZ')
  assert.ok(step(90).travelled * 60 > 4.65)
})

test('right drag orbits a moving walker, then eases back without changing course', t => {
  const { view, canvas, down, step } = walker(t)
  down('KeyW')
  step(16)
  event(canvas, 'pointerdown', { pointerType: 'mouse', pointerId: 2, button: 2, clientX: 50, clientY: 100 })
  event(canvas, 'pointermove', { pointerId: 2, clientX: 420, clientY: 90 })
  assert.equal(step(24).bearing, 0)
  assert.ok(view.pose.heading > 1.4)
  event(canvas, 'pointerup', { pointerId: 2, button: 2 })
  step(60)
  assert.ok(Math.abs(view.pose.heading) < .001)
  assert.ok(Math.abs(view.pose.x) < .001 && view.pose.z < 1)
  down('KeyQ')
  step(30)
  assert.ok(view.camera.position.x < -.4)
})

test('a slight misalignment gets help on both jambs, never through a blocked or narrow door', () => {
  for (const side of [-1, 1]) {
    const space = createWalkSpace(bounds, doorway())
    const pose = space.spawn([side * .4, .59], 0)
    const offset = space.doorwayOffset(pose, 0, -1)
    assert.ok(side * offset < 0 && Math.abs(offset) <= .18)
    for (const wallSet of [doorway(.25), [wall], [doorway()[0]], [...doorway(), { ...wall, z: -.32 }]]) {
      const blocked = createWalkSpace(bounds, wallSet)
      assert.equal(blocked.doorwayOffset(pose, 0, -1), 0)
    }
  }
})

test('assist respects manual steering and the normal body sweep', t => {
  const { view, step, down, up } = walker(t, { point: [.4, .6], boxes: doorway() })
  down('KeyW')
  assert.ok(step().offset < 0)
  down('KeyD')
  assert.equal(step().offset, 0)
  up('KeyD')
  step(50)
  assert.ok(view.pose.z < -.4)
  assert.ok(view.pose.x > .18 && view.pose.x <= .27)
})

test('a straight head-on collision reports the blocked motion without creeping sideways', t => {
  const { view, step, down } = walker(t, { point: [0, 1], boxes: [wall] })
  down('KeyW')
  const hit = step(60)
  assert.equal(hit.blocker, 'geometry')
  assert.ok(hit.requested > .04 && hit.travelled < .001)
  assert.equal(view.pose.x, 0)
  assert.ok(view.pose.z >= .4)
})

const person = { ...actorFootprint({ x: 0, z: 1, yaw: 0, halfLength: 0, radius: .3 }), base: -.2, top: 1.65 }
const trip = [[0, 5], [0, -4]]

test('a stationary student can be passed on a clear side before returning to the same route', t => {
  const rail = { ...wall, x: 1.15, z: 1, hw: .12, hd: 4 }
  const { view, step, messages } = walker(t, { obstacles: [person], boxes: [rail] })
  let arrivals = 0, left = 0
  view.followPath(trip, { onArrive: () => arrivals++ })
  for (let i = 0; i < 420; i++) {
    step()
    assert.ok(!overlapsWalker(person, view.pose))
    assert.ok(view.pose.x <= .75)
    left = Math.min(view.pose.x, left)
  }
  assert.deepEqual(messages, [])
  assert.equal(arrivals, 1)
  assert.ok(left < -.6)
  assert.ok(Math.hypot(view.pose.x, view.pose.z + 4) < .4)
})

test('a crossing student clears before a sidestep is needed', t => {
  const obstacles = [person]
  const { view, step } = walker(t, { obstacles })
  view.followPath(trip)
  step(100)
  assert.ok(view.pose.z > 1.57 && view.autoWalking)
  obstacles.pop()
  step(190)
  assert.equal(view.pose.x, 0)
  assert.ok(view.pose.z < -3.6)
})

test('a blocked narrow lane stops safely instead of forcing a pass', t => {
  const walls = [-.66, .66].map(x => ({ ...wall, x, z: 0, hw: .11, hd: 8 }))
  const { view, step, messages } = walker(t, { obstacles: [person], boxes: walls })
  view.followPath(trip, { onArrive: assert.fail })
  step(300)
  assert.equal(view.autoWalking, false)
  assert.match(messages[0], /blocked/i)
  assert.equal(view.pose.x, 0)
})

test('a wall within the arrival radius must not trigger the arrival callback', t => {
  const { view, step, messages } = walker(t, { boxes: [wall] })
  view.followPath([[0, 5], [0, -1]], { onArrive: assert.fail })
  step(320)
  assert.match(messages[0], /blocked/i)
})

test('manual input cancels a passing manoeuvre at once', t => {
  const { view, step, down, messages } = walker(t, { obstacles: [person] })
  view.followPath(trip, { onArrive: assert.fail })
  for (let i = 0; i < 180 && !step().passing; i++) {}
  assert.ok(step().passing)
  down('KeyS')
  assert.equal(view.autoWalking, false)
  assert.equal(step(40).passing, false)
  assert.deepEqual(messages, [])
})

test('auto-walk can pass separate people on the same leg', t => {
  const second = { ...person, z: -3, az: -3 }
  const { view, step, messages } = walker(t, { obstacles: [person, second] })
  let arrivals = 0
  view.followPath([[0, 5], [0, -7]], { onArrive: () => arrivals++ })
  step(690)
  assert.deepEqual(messages, [])
  assert.equal(arrivals, 1)
})

test('passing stays on the same level when both sides have steps', t => {
  const steps = [-1, 1].map(s => ({ ...wall, x: 1.45 * s, z: 1, hw: .9, hd: 4, top: .04, surface: true }))
  const { view, step, messages } = walker(t, { boxes: steps, obstacles: [person] })
  view.followPath(trip, { onArrive: assert.fail })
  step(300)
  assert.equal(view.pose.x, 0)
  assert.match(messages[0], /blocked/i)
})

for (const hz of [10, 30, 60]) {
  test('auto-walk clears a five-person queue and rejoins the path at ' + hz + ' Hz', t => {
    const obstacles = Array.from({ length: 5 }, (_, index) => {
      const z = 2 - index * 1.1
      return { ...person, z, az: z }
    })
    const { view, step, messages } = walker(t, { obstacles, hz })
    let arrivals = 0
    view.followPath([[0, 5], [0, -6]], { onArrive: () => arrivals++ })
    for (let i = 0; i < hz * 10; i++) {
      step()
      assert.ok(obstacles.every(body => !overlapsWalker(body, view.pose)))
    }
    assert.equal(arrivals, 1)
    assert.deepEqual(messages, [])
    assert.ok(Math.hypot(view.pose.x, view.pose.z + 6) < .4)
  })
}

test('auto-walk tries again when a passing lane opens after the initial wait', t => {
  const obstacles = [person, ...[-1.65, -.9, .9, 1.65].map(x => ({ ...person, x, ax: x }))]
  const { view, step, messages } = walker(t, { obstacles })
  let arrivals = 0
  view.followPath(trip, { onArrive: () => arrivals++ })
  for (let i = 0; i < 200 && step().stalled < 1.1; i++) {}
  assert.ok(step().stalled > 1.1)
  assert.equal(view.pose.x, 0)
  obstacles.splice(1)
  step(360)
  assert.equal(arrivals, 1)
  assert.deepEqual(messages, [])
})

test('a fully occupied bench exit cannot leave an automatic journey running in place', t => {
  const obstacles = [person]
  const { view, step, messages } = walker(t, { point: [0, 1], obstacles })
  assert.ok(view.sitOn({ x: 0, z: 1.8, facing: 0, seatHeight: .5, approach: [0, 1], exits: [[0, 1]] }))
  step(40)
  const route = [[0, 1.8], [0, -4]]
  assert.equal(view.followPath(route), false)
  assert.equal(view.autoWalking, false)
  assert.match(messages.at(-1), /stand/)
  obstacles.pop()
  step()
  assert.ok(view.followPath(route))
  step(250)
  assert.ok(!view.seated && !view.autoWalking && view.pose.z < -3.5)
})

for (const hz of [10, 30, 60]) {
  test('a permanent obstruction stops the follower within the stall budget at ' + hz + ' Hz', t => {
    const { view, step, messages } = walker(t, { boxes: [wall], hz })
    view.followPath(trip, { onArrive: assert.fail })
    let frames = 0
    for (let tick = 0; tick < 6 * hz && view.autoWalking; tick++) {
      const sample = step()
      // Only count consecutive stalled updates. Acceleration may take
      // several frames to move the first five centimetres.
      frames = sample.stalled > 0 || !view.autoWalking ? frames + 1 : 0
    }
    assert.equal(messages.length, 1)
    assert.match(messages[0], /blocked/)
    assert.ok(frames > 0 && frames <= 2.5 * hz, frames + ' update intervals')
    assert.equal(view.autoWalking, false)
  })
}
