// Benches the walker can sit on. Bench builders register a seat anchor at the
// middle of the seat board with the bench's facing (the direction a sitter looks,
// atan2(dx, dz) convention); everything else derives from that one anchor, so
// seats always match the rendered benches.

const approachDistance = .8

/** A seat record from a model-kit anchor { x, y, z, yaw }. */
export function seatFromAnchor({ x, y, z, yaw }, id) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw)
  // Sideways along the bench, for leaving when the front is blocked.
  const sx = Math.cos(yaw), sz = -Math.sin(yaw)
  const approach = [x + fx * approachDistance, z + fz * approachDistance]
  return {
    id, x: x + fx * .08, z: z + fz * .08, seatHeight: y, facing: yaw, approach,
    exits: [approach, [x + sx * 1.35, z + sz * 1.35], [x - sx * 1.35, z - sz * 1.35]],
  }
}

/**
 * Where a walker sitting at ground height `y` stands up to: the first exit (the
 * approach, then either end of the bench) with walkable support within a step of
 * `y` that `occupied` does not block. Returns the support { x, y, z } or null.
 */
export function standingExit(seat, y, supportAt, occupied = () => false) {
  for (const [x, z] of seat.exits) {
    const support = supportAt(x, z, y)
    if (support && !occupied([x, z])) return support
  }
  return null
}

/** The walker heading (forward = (sin h, -cos h)) that looks the way a seat faces. */
export const seatHeading = (seat) => Math.PI - seat.facing

/** How seated the walker is, 0–1, during { phase, t } of a sit or stand. */
export function sitPose({ phase, t }) {
  const ease = t * t * (3 - 2 * t)
  if (phase === 'standing') return 1 - ease
  if (phase === 'sitting') return ease
  return 1
}

/** Seats within `reach` of `pose`, nearest first. */
export function seatsNear(pose, seats, reach = 2.2) {
  return seats
    .map((seat) => ({ seat, distance: Math.hypot(seat.x - pose.x, seat.z - pose.z) }))
    .filter(({ distance }) => distance <= reach)
    .sort((a, b) => a.distance - b.distance)
    .map(({ seat }) => seat)
}
