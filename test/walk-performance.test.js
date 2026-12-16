import assert from 'node:assert/strict'
import test from 'node:test'
import { createWalkQuality } from '../src/walk-quality.js'
import { createWalkTiming } from '../src/walk-timing.js'

test('Auto lowers resolution only below Low, caps the reduction and recovers gradually', () => {
  const quality = createWalkQuality({ initialLevel: 1, windowMs: 100, cooldownMs: 0 })
  let now = 0
  quality.sample(now, 30)
  function deliver(count, interval) {
    for (let i = 0; i < count; i++) quality.sample(now += interval, 30)
    return quality.scale
  }
  assert.equal(deliver(4, 50), 1)
  assert.equal(quality.level, 0)
  assert.equal(deliver(3, 50), 1)
  assert.equal(deliver(1, 50), .85)
  assert.equal(deliver(4, 50), .72)
  assert.equal(deliver(20, 50), .72)
  assert.equal(deliver(14, 34), .72)
  assert.equal(deliver(1, 34), .85)
  assert.equal(deliver(15, 34), 1)
  assert.equal(quality.level, 0)
})

test('resets, long gaps and cooldown prevent accidental resolution changes', () => {
  const quality = createWalkQuality({ initialLevel: 0, windowMs: 100, cooldownMs: 1000 })
  for (const t of [0, 50, 100, 1500, 1550, 1600]) assert.equal(quality.sample(t, 30), false)
  quality.reset()
  for (const t of [1650, 1700, 1750, 1800]) assert.equal(quality.sample(t, 30), false)
  assert.equal(quality.sample(1850, 30), true)
  for (let t = 1900; t < 2850; t += 50) assert.equal(quality.sample(t, 30), false)
  assert.equal(quality.scale, .85)
  quality.restoreScale()
  assert.equal(quality.scale, 1)
})

test('opt-in frame measurement skips interruptions and keeps only the last result', () => {
  const timing = createWalkTiming()
  timing.frame(1)
  assert.deepEqual(timing.summary(), { running: false, seconds: 0, count: 0 })
  timing.start()
  for (let i = 0; i <= 18; i++) timing.frame(i * 20)
  timing.interrupt()
  for (const time of [20000, 20040, 20640]) timing.frame(time)
  timing.stop()
  timing.frame(30000)
  assert.deepEqual(timing.summary(), { running: false, count: 20, seconds: 1, fps: 20, median: 20, p95: 40 })
  timing.start()
  assert.deepEqual(timing.summary(), { running: true, seconds: 0, count: 0 })
  timing.frame(0)
  timing.frame(6000)
  assert.equal(timing.summary().p95, 5000)
})

test('active measurement stops after fifteen minutes and ignores later frames', () => {
  const timing = createWalkTiming()
  timing.start()
  for (let i = 0; i <= 46000; i++) timing.frame(i * 20)
  assert.deepEqual(timing.summary(), { running: false, count: 45000, seconds: 900, fps: 50, median: 20, p95: 20 })
})

test('a completed walk reports delivered frames by tier, not the settings selected afterwards', () => {
  const heap = [40, 58, 45]
  const timing = createWalkTiming(61_000, () => heap.shift() * 1e6)
  assert.equal(timing.report(), null)
  timing.start()
  for (let i = 0; i <= 3000; i++) timing.frame(i * 20, 'auto', 'standard', 1)
  assert.equal(timing.report(), null)
  timing.interrupt()
  for (let i = 0; i <= 25; i++) timing.frame(90000 + i * 40, 'auto', 'low', .85)
  const report = timing.report('b83aa8b')
  assert.deepEqual(report, {
    format: 'iul-walk-performance-v1', revision: 'b83aa8b',
    seconds: 61, count: 3025, median: 20, p95: 20, fps: 50,
    profiles: [
      { mode: 'auto', tier: 'standard', scale: 1, seconds: 60, count: 3000, median: 20, p95: 20, fps: 50 },
      { mode: 'auto', tier: 'low', scale: .85, seconds: 1, count: 25, median: 40, p95: 40, fps: 25 },
    ],
    periods: [{ seconds: 61, count: 3025, median: 20, p95: 20, fps: 50 }],
    jsHeapMB: { start: 40, peak: 58, end: 45 },
  })
  timing.start()
  assert.equal(timing.report(), null)
})

test('missing memory permission is explicit and export omits an invalid build identifier', () => {
  const timing = createWalkTiming(100, () => { throw new Error('unsupported') })
  timing.start()
  timing.frame(0)
  timing.frame(50)
  timing.stop()
  const report = timing.report('unknown')
  assert.equal(report.jsHeapMB, null)
  assert.equal(report.revision, null)
})

test('Auto steps down after repeated one-second stalls without counting an isolated pause', () => {
  const quality = createWalkQuality({ initialLevel: 1 })
  let now = 0
  const frame = ms => quality.sample(now += ms, 60)
  frame(0)
  for (let i = 0; i < 15; i++) {
    assert.equal(frame(1600), false)
    for (let j = 0; j < 30; j++) assert.equal(frame(17), false)
  }
  for (const ms of [1267, 17, 1500, 17, 17]) assert.equal(frame(ms), false)
  assert.equal(frame(1267), true)
  assert.equal(quality.level, 0)
  assert.equal(quality.scale, 1)
  // A change in tab visibility must discard even a very slow frame.
  for (let i = 0; i < 12; i++) {
    quality.reset()
    assert.equal(frame(1500), false)
    assert.equal(frame(1200), false)
  }
  assert.equal(quality.scale, 1)
})

test('a mix of sub-second and longer stalls reduces resolution on Low', () => {
  const quality = createWalkQuality({ initialLevel: 0, cooldownMs: 0 })
  let t = 0
  quality.sample(t, 30)
  for (let i = 0; i < 22; i++) quality.sample(t += i % 2 ? 1300 : 880, 30)
  assert.equal(quality.scale, .72)
  assert.equal(quality.level, 0)
})

test('five-minute readings expose later slowdowns and completion fires only on reaching the active limit', () => {
  const timing = createWalkTiming()
  let completions = 0
  timing.start(() => completions++)
  timing.frame(0)
  timing.frame(50)
  timing.stop()
  assert.equal(completions, 0)
  timing.start(() => completions++)
  for (const [start, step] of [[0, 20], [600_000, 25], [920_000, 40]]) {
    timing.interrupt()
    for (let elapsed = 0; elapsed <= 300_000; elapsed += step) timing.frame(start + elapsed)
  }
  timing.frame(1_300_000)
  timing.stop()
  const report = timing.report()
  assert.equal(completions, 1)
  assert.equal(report.seconds, 900)
  assert.deepEqual(report.periods.map(p => [p.seconds, p.p95, p.fps]), [[300, 20, 50], [300, 25, 40], [300, 40, 25]])
  assert.equal(report.periods.reduce((n, p) => n + p.count, 0), report.count)
})
