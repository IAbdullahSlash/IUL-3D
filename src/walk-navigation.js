import { getRouteFromPoint, getRouteToPoint } from './places.js'

// Route following for Walk mode. Plans come from the campus path graph in
// places.js (not a navmesh); the follower steers along them, looking a little
// ahead on straight runs, shortening its look-ahead before corners, slowing for
// sharp turns and for the final approach, and stopping short of people.

/**
 * A path from the walker to a place's entrance ({ placeId }) or to any walkable
 * point ({ point: [x, z] }). `canReach(target, from)` validates connectors with
 * the walker's own collision rules.
 */
export function planWalkPath(origin, destination, canReach, options) {
  if (destination.placeId) return getRouteFromPoint(origin, destination.placeId, canReach, undefined, options)
  return getRouteToPoint(origin, destination.point, canReach, undefined, options)
}

/**
 * Clear points `distance` from `target`, nearest the walker's side first, then
 * turning away from it in 45° steps either way. Duplicates (snapped onto the
 * same ground) are dropped.
 */
export function approachPoints(target, from, snap, distance = 2) {
  const dx = from[0] - target[0], dz = from[1] - target[1], length = Math.hypot(dx, dz)
  const facing = length > 1e-6 ? Math.atan2(dz, dx) : 0
  const spots = []
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const angle = facing + turn * Math.PI / 4
    const spot = snap([target[0] + Math.cos(angle) * distance, target[1] + Math.sin(angle) * distance])
    if (!spot || Math.hypot(spot.x - target[0], spot.z - target[1]) >= distance + 1) continue
    if (spots.some(s => Math.hypot(s.x - spot.x, s.z - spot.z) < .3)) continue
    spots.push(spot)
  }
  return spots
}

/**
 * A route from `from` to the first approach point around `target` that `plan`
 * can reach ({ ...route, spot }), or null. A person on the far side of a step,
 * wall or kerb can often be reached from another side.
 */
export function routeToApproach(target, from, snap, plan, distance = 2, tried = [], avoid = []) {
  for (const spot of approachPoints(target, from, snap, distance)) {
    // A side already tried on this walk (it stalled, or ended out of reach).
    if (tried.some(([x, z]) => Math.hypot(spot.x - x, spot.z - z) < .5)) continue
    const route = plan([spot.x, spot.z])
    // A route back through a place where an earlier attempt stalled is no better.
    if (route && !avoid.some(point => nearPolyline(point, route.points.slice(1), 1))) return { ...route, spot }
  }
  return null
}

function nearPolyline([x, z], points, within) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i]
    const dx = bx - ax, dz = bz - az, length = dx * dx + dz * dz
    const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < within) return true
  }
  return false
}

/** The first of approachPoints: a point `distance` short of `target` on the walker's side. */
export function findApproachPoint(target, from, snap, distance = 2) {
  return approachPoints(target, from, snap, distance)[0] ?? null
}

/**
 * The one arrival rule for walk mode: within this many metres of a route's end,
 * guidance announces arrival and a walk that is held up there has arrived rather
 * than been blocked (walk-guidance.js, walking.js).
 */
export const ARRIVAL_RADIUS = 2.5

const lookAhead = 1.6, cornerSlack = .3, arrival = ARRIVAL_RADIUS

// Try the shortest clear pass first. A queue can extend well past the
// first person. Keep the rejoin on this leg and within the sensed crowd.
export function passingLane(pose, corner, clear) {
  const dx = corner[0] - pose.x, dz = corner[1] - pose.z
  const distance = Math.hypot(dx, dz)
  if (distance < 1.5) return null
  const at = (forward, side) => ({
    x: pose.x + (dx * forward - dz * side) / distance,
    z: pose.z + (dz * forward + dx * side) / distance,
  })
  for (const reach of [3.4, 4.8, 6.8]) {
    const end = Math.min(reach, distance)
    for (const side of [.94, -.94, 1.65, -1.65, .72, -.72]) {
      const lane = [at(0, side), at(end - Math.min(.9, end * .35), side), at(end, 0)]
      if (clear(lane)) return lane
    }
    if (end === distance) break
  }
  return null
}

export function createPathFollower(points, { stopShort = .35 } = {}) {
  let index = 1, done = points.length < 2
  const end = points.at(-1)
  // Distance along the route to the start of each segment.
  const starts = [0]
  for (let i = 1; i < points.length; i++) starts.push(starts[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  return {
    get done() { return done },
    get points() { return points },
    get nextCorner() { return points[index] },
    get remainingPoints() { return points.slice(index) },
    /** Length of the route in metres. */
    get total() { return starts.at(-1) },
    /**
     * Where to steer from `position` ({ x, z }): an aim point, a speed factor (0–1),
     * the distance still to walk and the progress made along the route (metres).
     * Marks itself done within `stopShort` of the end.
     */
    step(position, endHeight = position.y) {
      const remainingToEnd = Math.hypot(end[0] - position.x, end[1] - position.z)
      if (done || (remainingToEnd <= stopShort && (endHeight == null || Math.abs(endHeight - position.y) <= .5))) {
        done = true
        return { x: position.x, z: position.z, speed: 0, remaining: 0, progress: starts.at(-1) }
      }
      // Advance past corners the walker has reached or passed.
      while (index < points.length - 1) {
        const [ax, az] = points[index - 1], [bx, bz] = points[index]
        const sx = bx - ax, sz = bz - az, length = Math.hypot(sx, sz) || 1
        const along = ((position.x - ax) * sx + (position.z - az) * sz) / length
        if (along < length - .6) break
        index++
      }
      const [ax, az] = points[index - 1], [bx, bz] = points[index]
      const sx = bx - ax, sz = bz - az, length = Math.hypot(sx, sz) || 1
      const t = Math.max(0, Math.min(1, ((position.x - ax) * sx + (position.z - az) * sz) / (length * length)))
      const toCorner = length * (1 - t)
      // Look ahead along the segment, but never past the corner by more than a little.
      const reach = Math.min(lookAhead, toCorner + (index < points.length - 1 ? cornerSlack : 0))
      const aimT = Math.min(1, t + reach / length)
      const aim = { x: ax + sx * aimT, z: az + sz * aimT }
      let speed = 1
      if (index < points.length - 1 && toCorner < 3) {
        const [cx, cz] = points[index + 1]
        const nx = cx - bx, nz = cz - bz, next = Math.hypot(nx, nz) || 1
        const cos = (sx * nx + sz * nz) / (length * next)
        speed = Math.min(speed, .55 + .45 * Math.max(0, cos))
      }
      const remaining = remainingToEnd - stopShort
      if (remaining < arrival) speed = Math.min(speed, Math.max(.3, remaining / arrival))
      return { ...aim, speed, remaining, progress: starts[index - 1] + length * t }
    },
  }
}
