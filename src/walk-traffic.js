// Include the end of a 6.8 m detour and room for a bike's footprint.
export const obstacleRange = 9

// The half-length is the straight portion of a rounded footprint. A student
// uses a circle; a bike's two ends follow its heading.
export function actorFootprint(actor) {
  const { x, z, yaw, radius, halfLength } = actor
  const dx = Math.sin(yaw) * halfLength, dz = Math.cos(yaw) * halfLength
  return { x, z, ax: x - dx, az: z - dz, dx: 2 * dx, dz: 2 * dz, radius }
}

export function footprintOffset(shape, x, z) {
  const lengthSq = shape.dx ** 2 + shape.dz ** 2
  const t = lengthSq ? Math.max(0, Math.min(1, ((x - shape.ax) * shape.dx + (z - shape.az) * shape.dz) / lengthSq)) : 0
  return [x - shape.ax - t * shape.dx, z - shape.az - t * shape.dz]
}

export function overlapsWalker(shape, walker, clearance = 0) {
  return Math.hypot(...footprintOffset(shape, walker.x, walker.z)) < shape.radius + walker.radius + clearance
}

// Predict whether a person will be in the bike's lane when its front arrives.
// A bike stays on its drive, progressively brakes and accelerates away again.
export function bikePace(bike, walker, motion, dt, others = []) {
  const fx = Math.sin(bike.yaw), fz = Math.cos(bike.yaw)
  const speed = 2.8
  let target = 1
  function yieldTo(person, vx, vz) {
    const dx = person.x - bike.x, dz = person.z - bike.z
    const ahead = dx * fx + dz * fz
    if (ahead < 0 || ahead > 7) return
    // The visitor gets a margin for stepping into the lane. Others (named
    // characters, students) stop the bike only if it would actually touch them;
    // someone standing beside the lane must not hold a bike there.
    const clearance = bike.radius + person.radius + (person === walker ? .22 : .02)
    const gap = ahead - bike.halfLength - clearance
    const across = dx * fz - dz * fx
    // A pedestrian already alongside the frame needs the bike to clear the
    // crossing. Keep going if the body is clear. The next pose still has to
    // pass the same footprint check, including when steering round a bend.
    if (ahead <= bike.halfLength && Math.abs(across) >= bike.radius + person.radius) return
    const closing = speed - vx * fx - vz * fz
    const contact = Math.max(0, Math.min(1.3, gap / Math.max(.1, closing)))
    if (Math.abs(across) > clearance && Math.abs(across + (vx * fz - vz * fx) * contact) > clearance) return
    const brakingDistance = Math.max(2.5, Math.min(5, closing * 1.05))
    target = Math.min(target, gap < .06 ? 0 : gap / brakingDistance)
  }
  yieldTo(walker, motion.x, motion.z)
  // One cue per approach. Ignore braking for someone else and use a
  // separate release threshold so small steering corrections stay quiet.
  bike.brakingForVisitor = target < (bike.brakingForVisitor ? 1 : .85)
  // Named characters carry their velocity (actors.update); others count as still.
  for (const other of others) yieldTo(other, other.vx ?? 0, other.vz ?? 0)
  bike.pace = Math.min(target, (bike.pace ?? 1) + dt * 1.4)
  return bike.pace
}

// Pick a passing side before the entrance narrows. Only yield here to the
// visitor or somebody already approaching from the other end. These claims
// live for a frame, so a person who turns away never locks a doorway.
function atNarrowing(actor, person, lateralX, lateralZ, canStand) {
  const dx = person.x - actor.x, dz = person.z - actor.z
  const ahead = dz * lateralX - dx * lateralZ
  if (ahead <= 0 || ahead > 4.5 || Math.abs(dx * lateralX + dz * lateralZ) > .7) return false
  if (person.yaw !== undefined && Math.cos(person.yaw - actor.yaw) > -.6) return false
  const spot = { x: actor.x - lateralZ * .95, z: actor.z + lateralX * .95,
    yaw: actor.yaw, radius: actor.radius, halfLength: 0 }
  const clear = side => canStand({ ...spot, x: spot.x + lateralX * side, z: spot.z + lateralZ * side })
  return clear(0) && !clear(.72) && !clear(-.72)
}

/** Keep one passing side until clear. A blocked pass waits in place. */
export function steerPastWalker(actor, previous, walker, dt, canStand, others = [], occupied = []) {
  const original = { x: actor.x, z: actor.z }
  // Far from the visitor, steer only round other people in range (named
  // characters, an escort): otherwise keep to the lane at no extra cost.
  const near = person => Math.abs(actor.x - person.x) < obstacleRange && Math.abs(actor.z - person.z) < obstacleRange
  if (Math.hypot(actor.x - walker.x, actor.z - walker.z) > obstacleRange && !actor.sideShift && !others.some(near)) return true
  const lateralX = Math.cos(actor.yaw), lateralZ = -Math.sin(actor.yaw)
  const path = actorFootprint(actor)
  // In the immediate vicinity, also leave space for students who have already
  // moved this frame. This covers opposing lanes and perpendicular crossings.
  const approaching = person => overlapsWalker(path, person, 1) ||
    (!actor.halfLength && atNarrowing(actor, person, lateralX, lateralZ, canStand))
  const obstacle = approaching(walker) ? walker : others.find(approaching)
  const across = obstacle ? (obstacle.x - actor.x) * lateralX + (obstacle.z - actor.z) * lateralZ : 0
  // Cross behind perpendicular traffic. Only sidestep on parallel paths.
  const crossing = obstacle && obstacle !== walker && Math.abs(Math.sin(obstacle.yaw - actor.yaw)) > .5
  const sign = Math.sign(actor.sideShift || -across) || 1
  const desired = obstacle && !crossing && !actor.halfLength
    ? sign * Math.min(1.45, Math.max(.48, actor.radius + obstacle.radius + .42 - Math.abs(across))) : 0
  const easing = 1 - Math.exp(-7 * dt)
  const current = actor.sideShift ?? 0
  const shift = current + Math.max(-4 * dt, Math.min(4 * dt, (desired - current) * easing))
  const candidates = Math.abs(shift) <= .015 ? [0] : actor.sideShift ? [shift, actor.sideShift] : [shift, -shift, 0]
  for (const offset of candidates) {
    actor.x = original.x + offset * lateralX
    actor.z = original.z + offset * lateralZ
    const shape = actorFootprint(actor)
    if (overlapsWalker(shape, walker) || others.some(other => {
      if (overlapsWalker(shape, other)) return true
      if (Math.abs(Math.sin(other.yaw - actor.yaw)) <= .5 || actor.halfLength) return false
      // Reserve the next metre for the first person crossing a short gap.
      // Recomputed every frame, so someone who leaves frees it immediately.
      const dx = actor.x - other.x, dz = actor.z - other.z
      const fx = Math.sin(other.yaw), fz = Math.cos(other.yaw)
      const ahead = dx * fx + dz * fz
      const edge = actor.radius + other.radius + .05
      const entering = Math.abs((previous.x - other.x) * fz - (previous.z - other.z) * fx) >= edge
      return entering && ahead > 0 && ahead < 1.4 && Math.abs(dx * fz - dz * fx) < edge
    })) continue
    // A later walker has not moved yet. Do not take their current spot,
    // even if they are expected to yield the crossing.
    if (occupied.some(peer => peer !== actor && overlapsWalker(shape, peer) &&
        Math.hypot(actor.x - peer.x, actor.z - peer.z) <= Math.hypot(previous.x - peer.x, previous.z - peer.z))) continue
    if (offset && !canStand(actor)) continue
    actor.sideShift = offset
    return true
  }
  Object.assign(actor, previous)
  // Forward motion may put the shoulder into a jamb. Straighten in place
  // before trying to move forward again, keeping the lane clock stopped.
  if (current && !desired) {
    actor.x += (shift - current) * lateralX
    actor.z += (shift - current) * lateralZ
    const shape = actorFootprint(actor)
    if (canStand(actor) && !overlapsWalker(shape, walker) &&
        !occupied.some(peer => peer !== actor && overlapsWalker(shape, peer)) &&
        !others.some(peer => overlapsWalker(shape, peer))) actor.sideShift = shift
    else Object.assign(actor, previous)
  }
  return false
}
