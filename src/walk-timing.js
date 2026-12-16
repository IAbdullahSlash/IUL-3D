// Optional on-device check. Count millisecond buckets instead of storing
// frame timestamps, inputs or positions. Retain one result for this tab.
export function createWalkTiming(limitMs = 15 * 60 * 1000) {
  let buckets, previous, count = 0, elapsed = 0, running = false
  const quantile = fraction => {
    let left = Math.ceil(count * fraction)
    for (let i = 0; i < buckets.length; i++) {
      left -= buckets[i]
      if (left <= 0) return i
    }
  }
  return {
    start() {
      buckets = new Uint32Array(5001)
      count = elapsed = 0
      previous = undefined
      running = true
    },
    interrupt() { previous = undefined },
    stop() { running = false },
    frame(time) {
      if (!running) return
      if (previous !== undefined && time > previous) {
        const gap = time - previous
        buckets[Math.min(buckets.length - 1, Math.round(gap))]++
        count++
        elapsed += gap
        if (elapsed >= limitMs) running = false
      }
      previous = time
    },
    summary() {
      const result = { running, count, seconds: Math.floor(elapsed / 1000) }
      if (count) Object.assign(result, {
        fps: Math.round(1000 * count / elapsed),
        median: quantile(.5), p95: quantile(.95),
      })
      return result
    },
  }
}
