import { Matrix4 } from 'three'
import { terraceArc, terraceBands } from './block-b-layout.js'
import { siteGroundY as groundLevel } from './campus-site.js'
import { footprintOffset } from './walk-traffic.js'

export const footRadius = 0.28
const bodyHeight = 1.69
const stepHeight = 0.42
const epsilon = 0.001
const cellSize = 7

function edgeFraction(x, z, ax, az, dx, dz) {
  const length = dx * dx + dz * dz
  return length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0
}

function hitsRing(ring, x, z, radius) {
  let inside = false
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length]
    if (radius) {
      const dx = bx - ax, dz = bz - az
      const t = edgeFraction(x, z, ax, az, dx, dz)
      if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < radius * radius) return true
    }
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) inside = !inside
  }
  return inside
}

function hitsSolid(box, x, z, radius) {
  if (box.ring) return hitsRing(box.ring, x, z, radius)
  const dx = x - box.x, dz = z - box.z
  if (box.circular) return dx * dx + dz * dz <= (box.hw + radius) ** 2
  const u = Math.max(0, Math.abs(box.c * dx - box.s * dz) - box.hw)
  const v = Math.max(0, Math.abs(box.s * dx + box.c * dz) - box.hd)
  return u * u + v * v <= radius * radius
}

function allowedSlide(dx, dz, contacts) {
  const fits = (x, z) => contacts.every(([nx, nz]) => x * nx + z * nz >= -epsilon * .05)
  if (fits(dx, dz)) return [dx, dz]
  let best = [0, 0], bestAmount = 0
  for (const [nx, nz] of contacts) {
    const inward = dx * nx + dz * nz
    const x = dx - inward * nx, z = dz - inward * nz
    const amount = dx * x + dz * z
    if (amount > bestAmount && fits(x, z)) {
      best = [x, z]
      bestAmount = amount
    }
  }
  return best
}

function contactNormal(solid, x, z) {
  if (solid.nx !== undefined) return [solid.nx, solid.nz]
  let nx = x - solid.x, nz = z - solid.z
  if (solid.radius !== undefined) {
    [nx, nz] = footprintOffset(solid, x, z)
  } else if (solid.ring) {
    let nearest = Infinity
    for (let i = 0; i < solid.ring.length; i++) {
      const [ax, az] = solid.ring[i], [bx, bz] = solid.ring[(i + 1) % solid.ring.length]
      const dx = bx - ax, dz = bz - az
      const t = edgeFraction(x, z, ax, az, dx, dz)
      const u = x - ax - dx * t, v = z - az - dz * t
      const distance = u * u + v * v
      if (distance < nearest) {
        nearest = distance
        nx = u
        nz = v
      }
    }
  } else if (!solid.circular) {
    const { c, s, hw, hd } = solid
    const u = c * nx - s * nz, v = s * nx + c * nz
    const du = u - Math.max(-hw, Math.min(hw, u)), dv = v - Math.max(-hd, Math.min(hd, v))
    nx = c * du + s * dv
    nz = -s * du + c * dv
  }
  const length = Math.hypot(nx, nz)
  return length > 0 ? [nx / length, nz / length] : null
}

// Collision follows each mesh's walk flag, not its render visibility, so render
// culling or detail reduction can never make a building passable. Turning a map
// layer off clears the flag deliberately (see setWalkSolid).
export const walkSolid = solid => solid.mesh?.userData.walkSolid !== false
export function setWalkSolid(mesh, enabled) { mesh.userData.walkSolid = enabled }

// Only geometry near the walker is queried every frame. The margin covers
// the avatar and camera radii even when they straddle a cell boundary.
export function createWalkSpace(outline, boxes, footprints = []) {
  const cells = new Map()
  const key = (x, z) => Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize)
  function add(solid, minX, minZ, maxX, maxZ) {
    for (let x = Math.floor((minX - 0.4) / cellSize); x <= Math.floor((maxX + 0.4) / cellSize); x++) {
      for (let z = Math.floor((minZ - 0.4) / cellSize); z <= Math.floor((maxZ + 0.4) / cellSize); z++) {
        const id = x + ',' + z
        if (!cells.has(id)) cells.set(id, [])
        cells.get(id).push(solid)
      }
    }
  }
  for (const box of boxes) {
    const dx = Math.abs(box.c) * box.hw + Math.abs(box.s) * box.hd
    const dz = Math.abs(box.s) * box.hw + Math.abs(box.c) * box.hd
    add(box, box.x - dx, box.z - dz, box.x + dx, box.z + dz)
  }
  for (const footprint of footprints) {
    const solid = Array.isArray(footprint) ? { ring: footprint, base: groundLevel, top: Infinity } : footprint
    const { ring } = solid
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1])
    add(solid,
      Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))
  }
  const signedArea = outline.reduce((area, [x, z], i) => {
    const [nextX, nextZ] = outline[(i + 1) % outline.length]
    return area + x * nextZ - nextX * z
  }, 0)
  const boundary = (signedArea >= 0 ? outline : [...outline].reverse()).map(([x, z], i, ring) => {
    const [bx, bz] = ring[(i + 1) % ring.length]
    const length = Math.hypot(bx - x, bz - z)
    return { x, z, nx: (z - bz) / length, nz: (bx - x) / length }
  })
  const near = (x, z) => cells.get(key(x, z)) ?? []

  function floorAt(x, z, ceiling, stepsOnly = false, radius = footRadius) {
    let height = groundLevel
    for (const solid of near(x, z)) {
      if ((!stepsOnly || solid.surface) && walkSolid(solid) && solid.top > height &&
        solid.top <= ceiling && hitsSolid(solid, x, z, radius)) height = solid.top
    }
    return height
  }

  function obstructionAt(x, y, z, radius, height) {
    const edge = boundary.find(edge => (x - edge.x) * edge.nx + (z - edge.z) * edge.nz < radius)
    if (edge) return edge
    for (const solid of near(x, z)) {
      if (!walkSolid(solid) || solid.top <= y + epsilon || solid.base >= y + height) continue
      if (hitsSolid(solid, x, z, radius)) return solid
    }
  }

  function clear(x, y, z, radius = footRadius, height = bodyHeight) {
    return y >= groundLevel - epsilon && !obstructionAt(x, y, z, radius, height)
  }

  function spawn([x, z], maxRadius = 6) {
    const check = (px, pz) => {
      const y = floorAt(px, pz, 0.85, true)
      return clear(px, y, pz) ? { x: px, y, z: pz, grounded: true, velocity: 0 } : null
    }
    const start = check(x, z)
    if (start) return start
    for (let r = 0.45; r <= maxRadius; r += 0.45) {
      const count = Math.ceil(2 * Math.PI * r / 0.48)
      for (let i = 0; i < count; i++) {
        const angle = i / count * Math.PI * 2
        const point = check(x + r * Math.cos(angle), z + r * Math.sin(angle))
        if (point) return point
      }
    }
    return null
  }

  /**
   * Walkable support at (x, z) within a step of `referenceY`: the floor there and
   * room to stand on it, or null. Unlike spawn(), it works at any height.
   */
  function supportAt(x, z, referenceY, radius = footRadius) {
    const y = floorAt(x, z, referenceY + stepHeight, true, radius)
    if (Math.abs(y - referenceY) > stepHeight || !clear(x, y, z, radius)) return null
    return { x, y, z }
  }

  // A small steering correction for an off-centre, head-on approach. The
  // centre line must already point through a gap between two tall jambs.
  // Return a signed offset, never move the body or bypass the normal sweep.
  function doorwayOffset({ x, y, z }, fx, fz) {
    const px = x + .48 * fx, pz = z + .48 * fz
    const jamb = (offset, radius) => obstructionAt(px - fz * offset, y + stepHeight,
      pz + fx * offset, radius, bodyHeight - stepHeight)
    const tall = hit => hit && hit.top > y + 1.5 && !hit.circular
    if (!tall(jamb(0, footRadius)) || jamb(0, .025)) return 0
    const side = tall(jamb(-footRadius, .04)) ? 1 : -1
    // No help rounding an exposed corner or walking along an endless wall.
    if (!tall(jamb(1.2 * side, 1))) return 0
    for (const size of [.06, .12, .18]) {
      const offset = size * side
      if (jamb(offset, footRadius)) continue
      // Check the full body beyond the threshold, including floor support.
      let height = y, clearLane = true
      for (let i = 1; i <= 10; i++) {
        const dx = fx * i * .1 - fz * offset, dz = fz * i * .1 + fx * offset
        const floor = supportAt(x + dx, z + dz, height)
        if (!floor) { clearLane = false; break }
        height = floor.y
      }
      if (clearLane) return offset
    }
    return 0
  }

  function restore({ x, y, z }) {
    if (![x, y, z].every(Number.isFinite) || !clear(x, y, z)) return null
    return { x, y, z, grounded: Math.abs(floorAt(x, z, y + epsilon) - y) <= epsilon, velocity: 0 }
  }

  function debugNearby(pose) {
    const solids = new Set()
    for (const dx of [-5, 0, 5]) for (const dz of [-5, 0, 5])
      for (const solid of near(pose.x + dx, pose.z + dz))
        if (walkSolid(solid) && solid.top > pose.y - .32 && solid.base < pose.y + 2.8) solids.add(solid)
    return [...solids].sort((a, b) =>
      Math.hypot((a.x ?? pose.x) - pose.x, (a.z ?? pose.z) - pose.z) -
      Math.hypot((b.x ?? pose.x) - pose.x, (b.z ?? pose.z) - pose.z)).slice(0, 125)
  }

  function actorContact(actors, from, x, y, z, radius) {
    for (const solid of actors) {
      if (solid.top <= y + epsilon || solid.base >= y + bodyHeight) continue
      const threshold = solid.radius + radius
      const distance = Math.hypot(...footprintOffset(solid, x, z))
      if (distance >= threshold) continue
      // A spawn or tight encounter may overlap briefly. Always allow separation.
      const before = Math.hypot(...footprintOffset(solid, from.x, from.z))
      if (before < threshold && distance > before) continue
      return solid
    }
  }

  function slide(position, dx, dz, actors, onContact, radius) {
    const reach = position.y + (position.grounded ? stepHeight : epsilon)
    const contacts = []
    for (let i = 0; i < 4 && Math.hypot(dx, dz) > 1e-6; i++) {
      const { x, y, z } = position
      const targetY = Math.max(y, floorAt(x + dx, z + dz, reach, true))
      let hit = obstructionAt(x + dx, targetY, z + dz, radius, bodyHeight) || actorContact(actors, position, x + dx, targetY, z + dz, radius)
      if (!hit) {
        position.x += dx
        position.z += dz
        position.y = targetY
        return
      }

      // Move up to contact before projecting the remaining motion onto the obstacle.
      let safe = 0, blocked = 1, safeY = y
      for (let j = 0; j < 8; j++) {
        const t = (safe + blocked) / 2, px = x + dx * t, pz = z + dz * t
        const py = Math.max(y, floorAt(px, pz, reach, true))
        const contact = obstructionAt(px, py, pz, radius, bodyHeight) || actorContact(actors, position, px, py, pz, radius)
        if (contact) {
          blocked = t
          hit = contact
        } else {
          safe = t
          safeY = py
        }
      }
      position.x += dx * safe
      position.z += dz * safe
      position.y = safeY
      onContact?.(hit)
      const normal = contactNormal(hit, position.x, position.z)
      if (!normal) return
      contacts.push(normal)
      const [slideX, slideZ] = allowedSlide(dx * (1 - safe), dz * (1 - safe), contacts)
      dx = slideX
      dz = slideZ
    }
  }

  // `radius` is the mover's body radius: walkers use footRadius and a bicycle a
  // little more. A wider body that already overlaps something (just after mounting
  // beside a wall) moves with the walking radius until it is clear again.
  function advance(position, dx, dz, dt, hop, actors = [], onContact, radius = footRadius) {
    if (hop && position.grounded) {
      position.velocity = 4
      position.grounded = false
    }
    const body = radius > footRadius && obstructionAt(position.x, position.y, position.z, radius, bodyHeight) ? footRadius : radius
    if (dx || dz) slide(position, dx, dz, actors, onContact, body)

    const floor = floorAt(position.x, position.z, position.y + epsilon)
    if (!position.grounded || position.y > floor + epsilon) {
      position.velocity -= dt * 15
      const y = Math.max(floor, position.y + position.velocity * dt)
      const hit = obstructionAt(position.x, y, position.z, body, bodyHeight)
      if (hit) {
        onContact?.(hit)
        position.velocity = Math.min(0, position.velocity)
      } else position.y = y
      position.grounded = position.y <= floor + epsilon
    }
    if (position.grounded) position.velocity = 0
  }
  // Test a short passing lane and its return to the route against the same
  // crowd and body used for movement. Require level support all the way, even
  // on a route that would normally permit steps.
  function clearPassage(position, lane, actors, radius = footRadius) {
    const probe = { x: position.x, y: position.y, z: position.z }
    for (const goal of lane) {
      const dx = goal.x - probe.x, dz = goal.z - probe.z
      const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .05))
      for (let i = 0; i < count; i++) {
        const x = probe.x + dx / count, z = probe.z + dz / count
        const floor = supportAt(x, z, probe.y, radius)
        if (!floor || onStair(x, z, floor.y) || Math.abs(floor.y - position.y) > .11 || Math.abs(floor.y - probe.y) > .11 ||
            actorContact(actors, probe, x, floor.y, z, radius)) return false
        Object.assign(probe, floor)
      }
    }
    return true
  }

  // Paving can partly cover an entrance step, leaving a rise smaller than
  // the normal ground tolerance. Check the modeled tread on the current
  // floor in both directions, including steps at the start of a segment.
  const stairs = boxes.filter(box => box.stair)
  function onStair(x, z, y) {
    return stairs.some(box => Math.abs(box.top - y) < epsilon && walkSolid(box) && hitsSolid(box, x, z, footRadius))
  }
  function isStepFree(a, b, startHeight) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const count = Math.max(1, Math.ceil(length / .22))
    let height = startHeight ?? spawn(a, 0)?.y
    if (height === undefined || onStair(a[0], a[1], height)) return false
    for (let i = 1; i <= count; i++) {
      const x = a[0] + (b[0] - a[0]) * i / count, z = a[1] + (b[1] - a[1]) * i / count
      const next = floorAt(x, z, height + .115, true)
      if (Math.abs(next - height) > .115 || onStair(x, z, next) || !clear(x, next, z)) return false
      height = next
    }
    return true
  }
  /**
   * Whether a walker can go straight from `a` to `b` without sliding round
   * anything: the whole body is checked every 5 cm along the line, climbing at
   * most a step at a time (drops are allowed). Returns the end height, or null.
   */
  function traverse(a, b, startHeight, actors, radius = footRadius) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    let height = startHeight ?? spawn(a, 0)?.y
    if (height === undefined || height === null) return null
    const count = Math.max(1, Math.ceil(length / 0.05))
    const dx = (b[0] - a[0]) / count, dz = (b[1] - a[1]) / count
    for (let i = 1; i <= count; i++) {
      const x = a[0] + dx * i, z = a[1] + dz * i
      const next = floorAt(x, z, height + stepHeight, true, radius)
      if (!Number.isFinite(next) || next - height > stepHeight || !clear(x, next, z, radius)) return null
      if (actors?.length && actorContact(actors, { x: x - dx, z: z - dz }, x, next, z, radius)) return null
      height = next
    }
    return height
  }
  return { spawn, restore, clear, advance, isStepFree, traverse, debugNearby, supportAt, doorwayOffset, clearPassage }
}

const solidShapes = new Set(['box', 'brick', 'stair', 'cylinder', 'round', 'bush'])

// Use the model's existing wall, post and stair instances so the walking
// surface follows the same dimensions and rotations as the rendered campus.
export function walkSpaceFromScene(outline, meshes, context, blockB) {
  const boxes = [], matrix = new Matrix4()
  for (const mesh of meshes) {
    const { layer, shape } = mesh.userData
    if (!solidShapes.has(shape) || !['buildings', 'terrain', 'furniture', 'trees'].includes(layer)) continue
    if (layer === 'trees' && shape !== 'cylinder') continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const e = matrix.elements
      const extY = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2
      const base = e[13] - extY, top = e[13] + extY
      if (top <= groundLevel + 0.02) continue
      const yaw = Math.atan2(e[8], e[10])
      const c = Math.cos(yaw), s = Math.sin(yaw)
      const hw = [0, 4, 8].reduce((sum, n) => sum + Math.abs(c * e[n] - s * e[n + 2]), 0) / 2
      const hd = [0, 4, 8].reduce((sum, n) => sum + Math.abs(s * e[n] + c * e[n + 2]), 0) / 2
      const level = Math.abs(e[1]) + Math.abs(e[9]) < 0.06
      const hasFooting = hw >= 0.12 && hd >= 0.12
      const surface = level && hasFooting && layer !== 'trees' && shape !== 'bush'
      // Paving patterns and painted markings share the underlying slab's height.
      // Step nosings and other low trim strips (no footing, a few cm tall, below
      // knee height) sit on walkable treads and must not block a step up.
      const lowTrim = level && !hasFooting && top - base < 0.08 && base < groundLevel + 0.9
      if ((layer === 'terrain' && (!surface || top - base < 0.02)) ||
        (level && !hasFooting && top < 0.45 && top - base < 0.04) || lowTrim) continue
      const circular = level && (shape === 'cylinder' || shape === 'round') && Math.abs(hw - hd) < 0.001
      boxes.push({ x: e[12], z: e[14], c, s, hw, hd, base, top, surface, circular, mesh, stair: shape === 'stair' })
    }
  }
  // Block B's curved terrace is an extruded outline, unlike the slab boxes.
  const c = Math.cos(blockB.rotation), s = Math.sin(blockB.rotation)
  const terrace = terraceBands.flatMap(({ outer, inner, sweeps, bottom, top }) => sweeps.map(sweep => ({
    ring: [...terraceArc(outer, sweep), ...terraceArc(inner, sweep).reverse()]
      .map(([x, z]) => [blockB.x + c * x + s * z, blockB.z - s * x + c * z]),
    base: bottom, top, surface: true,
  })))
  return createWalkSpace(outline, boxes, [...context, ...terrace])
}

export function walkDelta(yaw, forward, side, distance) {
  const factor = distance / Math.max(1, Math.hypot(forward, side))
  const s = Math.sin(yaw), c = Math.cos(yaw)
  return [(s * forward + c * side) * factor, (-c * forward + s * side) * factor]
}
