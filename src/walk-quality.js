// Graphics tiers for the campus renderer. Each tier sets a frame-rate target, a
// device-pixel-ratio cap, a pixel budget for the drawing buffer, the shadow map
// size, the share of the student crowd that is drawn, how many pooled lamps
// light the night, how many contact shadows ground nearby figures, and how many
// nearby NPCs and crowd students use animated characters (the walker always
// does), and how far
// Walk mode draws campus cells (walk-world-budget.js).
export const qualityLevels = [
  { name: 'low', fps: 30, pixelRatio: 1, pixelBudget: 1.0e6, shadowSize: 1024, students: .36, lamps: 2, contactShadows: 8, animatedNpcs: 2, animatedCrowd: 4, drawRange: 240, detailRange: 150 },
  { name: 'standard', fps: 60, pixelRatio: 1.25, pixelBudget: 1.8e6, shadowSize: 2048, students: .66, lamps: 4, contactShadows: 16, animatedNpcs: 6, animatedCrowd: 10, drawRange: 300, detailRange: 180 },
  { name: 'high', fps: 60, pixelRatio: 1.65, pixelBudget: 3.2e6, shadowSize: 4096, students: 1, lamps: 5, contactShadows: 24, animatedNpcs: 8, animatedCrowd: 16, drawRange: 380, detailRange: 220 },
]

// Auto starts from device hints and steps down on measured frame delivery; the
// other modes hold one tier. Battery saver is the low tier on a smaller buffer.
export const qualityModes = ['auto', 'low', 'standard', 'high', 'battery']
const battery = { ...qualityLevels[0], name: 'battery', pixelRatio: .9, pixelBudget: .7e6, contactShadows: 6 }

export function qualityProfile(mode, autoLevel) {
  if (mode === 'battery') return { ...battery, level: 0 }
  const fixed = qualityLevels.findIndex((tier) => tier.name === mode)
  const level = fixed >= 0 ? fixed : autoLevel
  return { ...qualityLevels[level], level }
}

/** Device memory and core count are hints only; measurement decides afterwards. */
export function initialWalkQuality({ touch, memory, cores }) {
  // Auto starts no higher than Standard (2048 shadows, the plan's budget);
  // High is a deliberate choice in Walk settings.
  if (touch && ((memory && memory <= 2) || (cores && cores <= 4))) return 0
  return 1
}

/**
 * DPR = min(device, tier cap, sqrt(pixel budget / CSS pixels)). The budget wins
 * even below 1 on very large screens; 0.25 is a floor against an unreadable view.
 */
export function renderPixelRatio(profile, deviceRatio, width, height) {
  const budget = Math.sqrt(profile.pixelBudget / Math.max(1, width * height))
  return Math.max(.25, Math.min(deviceRatio || 1, profile.pixelRatio, budget))
}

/**
 * Samples the timestamps of delivered frames. A window of about three seconds is
 * over budget when the mean interval exceeds the target by 20% and most frames
 * miss it by 30%. Two such windows in a row drop one tier, followed by a cooldown.
 * Three intervals longer than one second in six delivered frames count
 * as sustained trouble, even if the GPU delivers intervening frames in a
 * burst. Lifecycle events, dialogs and flights reset sampling in the scene.
 */
export function createWalkQuality({ initialLevel = 2, windowMs = 3000, cooldownMs = 10000 } = {}) {
  // Below Low, change only the 3D drawing buffer. The HUD stays at the
  // browser's native scale. Reclaim resolution after sustained recovery.
  const scales = [1, .85, .72]
  const stalls = []
  let reduction = 0, stableWindows = 0, delivered = 0
  let level = initialLevel, frames = 0, slow = 0, elapsed = 0, overWindows = 0, cooldownUntil = 0, previous
  function reset() {
    frames = slow = elapsed = overWindows = stableWindows = 0
    previous = undefined
    delivered = 0
    stalls.length = 0
  }
  function drop(timestamp) {
    if (level > 0) level--
    else if (reduction < scales.length - 1) reduction++
    else return false
    reset()
    previous = timestamp
    cooldownUntil = timestamp + cooldownMs
    return true
  }
  return {
    get level() { return level },
    get scale() { return scales[reduction] },
    restoreScale() { reduction = 0; reset() },
    reset,
    sample(timestamp, targetFps) {
      const interval = timestamp - previous
      previous = timestamp
      if (timestamp < cooldownUntil || !Number.isFinite(interval) || interval <= 0) return false
      delivered++
      if (interval > 1000) {
        frames = slow = elapsed = overWindows = stableWindows = 0
        while (stalls.length && delivered - stalls[0] >= 6) stalls.shift()
        stalls.push(delivered)
        return stalls.length >= 3 && drop(timestamp)
      }
      const budget = 1000 / targetFps
      frames++
      elapsed += interval
      if (interval > budget * 1.3) slow++
      if (elapsed < windowMs) return false
      const over = elapsed / frames > budget * 1.2 && slow / frames > .5
      const steady = elapsed / frames <= budget * 1.08 && slow / frames < .05
      frames = slow = elapsed = 0
      overWindows = over ? overWindows + 1 : 0
      stableWindows = steady ? stableWindows + 1 : 0
      if (overWindows >= 2) return drop(timestamp)
      if (!reduction || stableWindows < 5) return false
      reduction--
      reset()
      previous = timestamp
      cooldownUntil = timestamp + cooldownMs
      return true
    },
  }
}
