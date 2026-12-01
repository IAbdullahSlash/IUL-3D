import assert from 'node:assert/strict'
import test from 'node:test'
import { sensorAngles } from '../src/walk-gyro.js'
import { angleDelta } from '../src/walk-motion.js'
import { createWalkQuality, initialWalkQuality } from '../src/walk-quality.js'
import { isDoubleTap, joystickAxes } from '../src/walk-touch.js'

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

test('mobile quality starts from device hints and lowers only after sustained frame drops', () => {
  assert.equal(initialWalkQuality({ touch: true, memory: 3, cores: 8 }), 1)
  assert.equal(initialWalkQuality({ touch: true, memory: 8, cores: 4 }), 0)
  assert.equal(initialWalkQuality({ touch: false, memory: 2, cores: 2 }), 2)
  const mobile = createWalkQuality(true, 2)
  for (let i = 0; i <= 48; i++) assert.equal(mobile.sample(i * 33 + (i === 23 ? 150 : 0)), false)
  for (let i = 0; i < 48; i++) assert.equal(mobile.sample(2000 + i * 60), false)
  assert.equal(mobile.sample(2000 + 48 * 60), true)
  assert.equal(mobile.level, 1)
  const desktop = createWalkQuality(false, 2)
  for (let i = 0; i <= 48; i++) assert.equal(desktop.sample(i * 100), false)
})
