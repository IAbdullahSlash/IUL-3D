// Aggregate on the device. Never retain individual frames, inputs or locations.
// The final histogram bucket includes every interval of five seconds or more.
function intervals() {
  const buckets = new Uint32Array(5001)
  let count = 0, elapsed = 0
  function percentile(fraction) {
    let left = Math.ceil(count * fraction)
    for (let i = 0; i < buckets.length; i++) {
      left -= buckets[i]
      if (left <= 0) return i
    }
  }
  return {
    get elapsed() { return elapsed },
    add(gap) {
      buckets[Math.min(buckets.length - 1, Math.round(gap))]++
      count++
      elapsed += gap
    },
    summary() {
      const result = { count, seconds: Math.floor(elapsed / 1000) }
      if (count) Object.assign(result, {
        fps: Math.round(1000 * count / elapsed),
        median: percentile(.5), p95: percentile(.95),
      })
      return result
    },
  }
}

export function createWalkTiming(limitMs = 15 * 60 * 1000, readHeap = () => undefined) {
  let all, previous, profiles, periods, heap, nextSample, onComplete, running = false
  function sampleHeap() {
    // Chromium can expose approximate JS heap usage. Other engines may omit
    // it. Never infer device RAM, GPU use or temperature from this number.
    try {
      const bytes = readHeap()
      if (!(Number.isFinite(bytes) && bytes > 0)) return
      const mb = Math.round(bytes / 1e6)
      heap = { start: heap?.start ?? mb, peak: Math.max(heap?.peak ?? 0, mb), end: mb }
    } catch { /* Measurement still works when browser metrics are restricted. */ }
  }
  function stop() {
    if (running) sampleHeap()
    running = false
    onComplete = undefined
  }
  return {
    start(completed) {
      onComplete = completed
      periods = []
      all = intervals()
      profiles = new Map()
      previous = heap = undefined
      nextSample = 60000
      running = true
      sampleHeap()
    },
    interrupt() { previous = undefined },
    stop,
    frame(time, mode = 'auto', tier = 'standard', scale = 1) {
      if (!running) return
      if (previous !== undefined && time > previous) {
        const gap = time - previous
        const key = mode + '/' + tier + '/' + scale
        if (!profiles.has(key)) profiles.set(key, { mode, tier, scale, samples: intervals() })
        profiles.get(key).samples.add(gap)
        // Keep five-minute groups of active frames to expose slowdowns
        // later in the walk. Each interval belongs to the group it began in.
        const index = Math.floor(all.elapsed / 300_000)
        const period = periods[index] ??= intervals()
        period.add(gap)
        all.add(gap)
        if (all.elapsed >= limitMs) {
          const completed = onComplete
          stop()
          completed?.()
        } else if (all.elapsed >= nextSample) {
          sampleHeap()
          nextSample = all.elapsed + 60000
        }
      }
      previous = time
    },
    summary() {
      return { running, ...(all?.summary() ?? { count: 0, seconds: 0 }) }
    },
    report(revision) {
      if (running || !all?.elapsed) return null
      return {
        format: 'iul-walk-performance-v1',
        revision: /^[a-f0-9]{7,40}$/i.test(revision) ? revision : null,
        ...all.summary(),
        profiles: [...profiles.values()].map(({ mode, tier, scale, samples }) =>
          ({ mode, tier, scale, ...samples.summary() })),
        periods: periods.map(samples => samples.summary()),
        jsHeapMB: heap ?? null,
      }
    },
  }
}
