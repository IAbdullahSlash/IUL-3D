export const qualityLevels = [
  { pixelRatio: 1, shadowSize: 1024, students: .36 },
  { pixelRatio: 1.25, shadowSize: 2048, students: .66 },
  { pixelRatio: 1.65, shadowSize: 4096, students: 1 },
]

export function initialWalkQuality({ touch, memory, cores }) {
  if (!touch) return 2
  if ((memory && memory <= 2) || (cores && cores <= 4)) return 0
  if ((memory && memory <= 4) || (cores && cores <= 6)) return 1
  return 2
}

export function createWalkQuality(touch, startingLevel) {
  let level = startingLevel, frames = 0, slow = 0, elapsed = 0, previous
  function reset() {
    frames = slow = elapsed = 0
    previous = undefined
  }
  return {
    get level() { return level },
    reset,
    sample(timestamp) {
      if (!touch || level === 0) return false
      if (previous === undefined) { previous = timestamp; return false }
      const interval = timestamp - previous
      previous = timestamp
      frames++
      if (interval > 44) slow++
      elapsed += Math.min(interval, 140)
      if (frames < 48) return false
      const drop = slow >= 34 && elapsed / frames > 46
      reset()
      if (drop) level--
      return drop
    },
  }
}
