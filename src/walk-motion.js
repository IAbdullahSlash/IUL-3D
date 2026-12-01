// Keep visual motion separate from the collision position. Three time constants
// bring the camera and avatar within 5% of the new tread in about 0.3 seconds.
export function easeWalkHeight(current, height, dt, grounded, reducedMotion) {
  if (!grounded || reducedMotion) return height
  const remaining = current - height
  if (Math.abs(remaining) < .002) return height
  return height + Math.max(-.42, Math.min(.42, remaining)) * Math.exp(-10 * dt)
}

export function walkBob(phase, amount) {
  return Math.sin(phase * 2) * Math.min(1, amount) * .025
}

export function angleDelta(now, previous) {
  const angle = now - previous
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}
