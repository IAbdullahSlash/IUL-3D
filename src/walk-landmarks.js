// Chooses the landmark zone that names the walker's surroundings. A zone is a
// rotated rectangle ({ x, z, rotation, hw, hd }) or a corridor along a polyline
// ({ points, halfWidth }). Hysteresis keeps the label steady at boundaries: the
// current zone holds until the walker is `exitMargin` metres outside it, unless a
// higher-priority zone takes over (a zone may set a shorter `exitMargin` of its
// own), and a new zone must persist for `dwell`
// seconds before the label changes.

function segmentDistance(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, length = dx * dx + dz * dz
  const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0
  return Math.hypot(x - ax - t * dx, z - az - t * dz)
}

export function zoneContains(zone, x, z, margin = 0) {
  if (zone.kind === 'corridor') {
    for (let i = 1; i < zone.points.length; i++)
      if (segmentDistance(x, z, zone.points[i - 1], zone.points[i]) <= zone.halfWidth + margin) return true
    return false
  }
  const dx = x - zone.x, dz = z - zone.z, c = Math.cos(zone.rotation), s = Math.sin(zone.rotation)
  return Math.abs(c * dx - s * dz) <= zone.hw + margin && Math.abs(s * dx + c * dz) <= zone.hd + margin
}

const area = (zone) => zone.kind === 'corridor' ? Infinity : zone.hw * zone.hd

/** The zone that should name `pose`, ignoring dwell: see the module comment. */
export function selectLandmarkZone(pose, previousZone, zones, exitMargin = 3) {
  let best = null
  for (const zone of zones) {
    if (!zoneContains(zone, pose.x, pose.z)) continue
    if (!best || zone.priority > best.priority || (zone.priority === best.priority && area(zone) < area(best))) best = zone
  }
  const holds = previousZone && zoneContains(previousZone, pose.x, pose.z, previousZone.exitMargin ?? exitMargin)
  if (holds && (!best || best.priority <= previousZone.priority)) return previousZone
  return best
}

export function createLandmarkTracker(zones, { exitMargin = 3, dwell = .5 } = {}) {
  let current, candidate = null, since = 0
  return {
    get current() { return current ?? null },
    /** `time` is in seconds. Returns the zone now naming the walker, or null. */
    update(pose, time) {
      const target = selectLandmarkZone(pose, current ?? null, zones, exitMargin)
      if (current === undefined) {
        current = target
        return current
      }
      if (target === current) {
        candidate = null
        return current
      }
      if (candidate !== target) {
        candidate = target
        since = time
      }
      if (time - since >= dwell) {
        current = target
        candidate = null
      }
      return current
    },
    /** Forgets the label, as after a jump: the next update names the new place at once. */
    reset() {
      current = undefined
      candidate = null
    },
  }
}
