import test from 'node:test'
import assert from 'node:assert/strict'
import { createWalkingView } from '../src/walking.js'
import { createWalkSpace } from '../src/walk-space.js'

const bounds = [[-15, -15], [15, -15], [15, 15], [-15, 15]]
const wall = { x: 0, z: 0, hw: 2, hd: .12, c: 1, s: 0, base: -.2, top: 2.5 }
const doorway = (half = .55) => [-1, 1].map(side => ({ ...wall, x: side * (wall.hw + half) }))
const event = (target, type, data) => target.dispatchEvent(Object.assign(new Event(type), data))

// Use real inputs, camera, integration and collisions without a renderer.
function walker(t, { point = [0, 5], boxes = [], hz = 60 } = {}) {
  globalThis.document = new EventTarget()
  globalThis.window = new EventTarget()
  const host = new EventTarget(), canvas = new EventTarget()
  host.focus = canvas.setPointerCapture = () => {}
  canvas.hasPointerCapture = () => false
  let sample
  const view = createWalkingView({
    host, canvas, reducedMotion: { matches: false },
    createSpace: () => createWalkSpace(bounds, boxes),
    createAvatar: () => ({ update() {}, dispose() {} }),
    onMotion: report => { sample = report }, onChange() {}, invalidate() {},
  })
  t.after(() => { view.dispose(); delete globalThis.window; delete globalThis.document })
  assert.ok(view.start(point, 0, 0))
  return {
    view, canvas,
    down: code => event(host, 'keydown', { code }),
    up: code => event(window, 'keyup', { code }),
    step(count = 1) {
      for (let i = 0; i < count; i++) view.update(1 / hz, [])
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
