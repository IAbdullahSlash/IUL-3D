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

/** Prefer a continuous sidestep away from the walker, then yield in place. */
export function steerPastWalker(actor, previous, walker, dt, canStand) {
  const length = Math.hypot(actor.x - walker.x, actor.z - walker.z)
  const original = { x: actor.x, z: actor.z }
  if (length > 5 && !actor.sideShift) return true
  const lateralX = Math.cos(actor.yaw), lateralZ = -Math.sin(actor.yaw)
  const across = (walker.x - actor.x) * lateralX + (walker.z - actor.z) * lateralZ
  const sign = Math.sign(actor.sideShift || -across) || 1
  const approaching = overlapsWalker(actorFootprint(actor), walker, actor.halfLength ? 1.5 : 1)
  const desired = approaching ? sign * Math.min(1.45, Math.max(.48, actor.radius + walker.radius + .42 - Math.abs(across))) : 0
  const easing = 1 - Math.exp(-7 * dt)
  const shift = (actor.sideShift ?? 0) + (desired - (actor.sideShift ?? 0)) * easing
  const candidates = Math.abs(shift) > .015 ? [shift, -shift, 0] : [0]
  for (const offset of candidates) {
    actor.x = original.x + offset * lateralX
    actor.z = original.z + offset * lateralZ
    if (overlapsWalker(actorFootprint(actor), walker)) continue
    if (offset && !canStand(actor)) continue
    actor.sideShift = offset
    return true
  }
  Object.assign(actor, previous)
  return false
}
