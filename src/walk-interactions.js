// Chooses who the walker can talk to: the nearest NPC within reach and roughly
// ahead (within 60° of the view), or anyone close enough to touch. A walker
// facing `heading` looks along (sin heading, -cos heading), as in walking.js.
export function selectInteractable(pose, heading, candidates, { reach = 3, cone = Math.PI / 3, touch = 1.2 } = {}) {
  if (!pose) return null
  const fx = Math.sin(heading), fz = -Math.cos(heading)
  let best = null, bestDistance = Infinity
  for (const candidate of candidates) {
    const dx = candidate.x - pose.x, dz = candidate.z - pose.z, distance = Math.hypot(dx, dz)
    if (distance > reach || Math.abs(candidate.y - pose.y) > 1.2) continue
    const ahead = distance < 1e-6 ? 1 : (dx * fx + dz * fz) / distance
    if (distance > touch && ahead < Math.cos(cone)) continue
    if (distance < bestDistance) { best = candidate; bestDistance = distance }
  }
  return best
}
