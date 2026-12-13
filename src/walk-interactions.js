// Rank nearby people and benches in view space. One metre closer and
// looking straight at a person instead of 60° off-axis carry similar weight.
function score(pose, heading, candidate, { reach = 3, cone = Math.PI / 3, touch = 1.2, visible }) {
  const seat = candidate.kind === 'seat'
  const dx = candidate.x - pose.x, dz = candidate.z - pose.z, distance = Math.hypot(dx, dz)
  if (distance > (seat ? 1.9 : reach) || Math.abs(candidate.y - pose.y) > 1.2) return Infinity
  const ahead = distance < 1e-6 ? 1 : (dx * Math.sin(heading) - dz * Math.cos(heading)) / distance
  if (distance > (seat ? 1 : touch) && ahead < Math.cos(cone)) return Infinity
  if (visible && !visible(candidate)) return Infinity
  return distance + 2 * (1 - ahead)
}

export function selectInteractable(pose, heading, candidates, options = {}) {
  if (!pose) return null
  let best = null, bestScore = Infinity
  for (const candidate of candidates) {
    const value = score(pose, heading, candidate, options)
    if (value < bestScore) { best = candidate; bestScore = value }
  }
  return best
}

// Keep a close contest stable for 250 ms. Never hold onto a target that's
// gone out of reach, behind a wall or on a different floor.
export function createInteractionFocus() {
  let current, challenger, since
  return function focus(pose, candidates, now, options = {}) {
    const next = selectInteractable(pose, pose?.heading, candidates, options)
    if (next && current && next !== current && candidates.includes(current)) {
      const difference = score(pose, pose.heading, current, options) - score(pose, pose.heading, next, options)
      if (difference < .6) {
        if (challenger !== next) { challenger = next; since = now }
        if (now - since < 250) return current
      }
    }
    challenger = null
    current = next
    return current
  }
}
