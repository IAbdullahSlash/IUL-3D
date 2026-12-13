import assert from 'node:assert/strict'
import test from 'node:test'
import { sensorAngles } from '../src/walk-gyro.js'
import { angleDelta } from '../src/walk-motion.js'
import { createWalkQuality, initialWalkQuality } from '../src/walk-quality.js'
import { bindWalkTouch, holdTime, isDoubleTap, joystickAxes } from '../src/walk-touch.js'

test('a touch double-tap must stay close in both time and screen distance', () => {
  const first = { time: 20, clientX: 130, clientY: 160 }
  assert.equal(isDoubleTap(first, { time: 270, clientX: 143, clientY: 169 }), true)
  assert.equal(isDoubleTap(first, { ...first, time: 321 }), false)
  assert.equal(isDoubleTap(first, { ...first, clientX: 157 }), false)
})

test('the joystick dead zone and diagonal clamp keep steering predictable', () => {
  assert.equal(joystickAxes(2, 0).side, 0)
  const diagonal = joystickAxes(40, -40)
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 34) < 1e-7)
  assert.ok(Math.abs(Math.hypot(diagonal.side, diagonal.forward) - 1) < 1e-7)
  assert.ok(diagonal.side > 0 && diagonal.forward > 0)
})

test('phone orientation maps upright movement to view angles and wraps heading safely', () => {
  const straight = sensorAngles({ alpha: 0, beta: 90, gamma: 0 })
  assert.ok(Math.abs(straight.heading) < 1e-6 && Math.abs(straight.pitch) < 1e-6)
  assert.ok(sensorAngles({ alpha: 30, beta: 90, gamma: 0 }).heading < -.5)
  assert.ok(sensorAngles({ alpha: 0, beta: 65, gamma: 0 }).pitch < -.42)
  assert.equal(sensorAngles({ alpha: null, beta: 90, gamma: 0 }), null)
  assert.ok(Math.abs(angleDelta(-Math.PI + .02, Math.PI - .02) - .04) < 1e-6)
})

test('quality starts from device hints and lowers only after sustained slow frames', () => {
  assert.equal(initialWalkQuality({ touch: true, memory: 3, cores: 8 }), 1)
  assert.equal(initialWalkQuality({ touch: true, memory: 8, cores: 4 }), 0)
  assert.equal(initialWalkQuality({ touch: false, memory: 2, cores: 2 }), 1)
  assert.equal(initialWalkQuality({ touch: false, memory: 16, cores: 12 }), 1, 'Auto never starts on High')
  assert.equal(initialWalkQuality({ touch: true, memory: 12, cores: 8 }), 1)
  const quality = createWalkQuality({ initialLevel: 2 })
  // Smooth 30 fps frames with one hitch never drop a 30 fps target.
  for (let i = 0; i <= 300; i++) assert.equal(quality.sample(i * 33 + (i === 23 ? 150 : 0), 30), false)
  // One slow window is not enough; the second in a row drops a tier.
  let t = 20000, dropped = false
  for (let i = 0; i < 200 && !dropped; i++) dropped = quality.sample(t += 60, 30)
  assert.equal(dropped, true)
  assert.equal(quality.level, 1)
  assert.ok(t - 20000 > 6000, 'needs two windows of about three seconds')
})

test('a second thumb can orbit while the joystick keeps moving and cancel restores steering', async () => {
  const canvas = new EventTarget(), controller = new AbortController()
  canvas.setPointerCapture = () => {}
  canvas.hasPointerCapture = () => false
  const send = (type, pointerId, clientX, clientY) => canvas.dispatchEvent(Object.assign(new Event(type), {
    pointerId, pointerType: 'touch', button: 0, clientX, clientY,
  }))
  const changes = [], movements = [], rotations = []
  const joystick = {
    parentElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
    style: { setProperty() {} }, clientWidth: 100,
  }
  bindWalkTouch({
    canvas, host: { focus() {} }, joystick, signal: controller.signal, paused: () => false,
    onFreeLook: active => changes.push(active), onMove: (x, y) => movements.push([x, y]),
    onLook: (dx, dy) => rotations.push([dx, dy]), onTap: assert.fail, onDoubleTap: assert.fail,
  })
  send('pointerdown', 1, 80, 80)
  await new Promise(resolve => setTimeout(resolve, holdTime + 10))
  send('pointermove', 1, 80, 40)
  send('pointerdown', 2, 250, 80)
  send('pointermove', 2, 270, 87)
  send('pointercancel', 2, 270, 87)
  assert.deepEqual(changes, [true, false])
  assert.deepEqual(movements.at(-1), [0, 1])
  assert.deepEqual(rotations, [[20, 7]])
  controller.abort()
  assert.ok(joystick.hidden)
  assert.deepEqual(movements.at(-1), [0, 0])
})
