import { Matrix4 } from 'three'
import { terraceArc, terraceBands } from './block-b-layout.js'
import { siteGroundY as groundLevel } from './campus-site.js'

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

function contactNormal(solid, x, z) {
  if (solid.nx !== undefined) return [solid.nx, solid.nz]
  let nx = x - solid.x, nz = z - solid.z
  if (solid.ring) {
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

  function floorAt(x, z, ceiling, stepsOnly = false) {
    let height = groundLevel
    for (const solid of near(x, z)) {
      if ((!stepsOnly || solid.surface) && solid.mesh?.visible !== false && solid.top > height &&
        solid.top <= ceiling && hitsSolid(solid, x, z, footRadius)) height = solid.top
    }
    return height
  }

  function obstructionAt(x, y, z, radius, height) {
    const edge = boundary.find(edge => (x - edge.x) * edge.nx + (z - edge.z) * edge.nz < radius)
    if (edge) return edge
    for (const solid of near(x, z)) {
      if (solid.mesh?.visible === false || solid.top <= y + epsilon || solid.base >= y + height) continue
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

  function slide(position, dx, dz) {
    const reach = position.y + (position.grounded ? stepHeight : epsilon)
    for (let i = 0; i < 3 && (dx || dz); i++) {
      const { x, y, z } = position
      const targetY = Math.max(y, floorAt(x + dx, z + dz, reach, true))
      let hit = obstructionAt(x + dx, targetY, z + dz, footRadius, bodyHeight)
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
        const contact = obstructionAt(px, py, pz, footRadius, bodyHeight)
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
      const normal = contactNormal(hit, position.x, position.z)
      if (!normal) return
      const [nx, nz] = normal, inward = dx * nx + dz * nz
      if (inward >= 0) return
      dx = (dx - inward * nx) * (1 - safe)
      dz = (dz - inward * nz) * (1 - safe)
    }
  }

  function advance(position, dx, dz, dt, hop) {
    if (hop && position.grounded) {
      position.velocity = 4
      position.grounded = false
    }
    if (dx || dz) slide(position, dx, dz)

    const floor = floorAt(position.x, position.z, position.y + epsilon)
    if (!position.grounded || position.y > floor + epsilon) {
      position.velocity -= dt * 15
      const y = Math.max(floor, position.y + position.velocity * dt)
      if (clear(position.x, y, position.z)) position.y = y
      else position.velocity = Math.min(0, position.velocity)
      position.grounded = position.y <= floor + epsilon
    }
    if (position.grounded) position.velocity = 0
  }
  return { spawn, clear, advance }
}

const solidShapes = new Set(['box', 'brick', 'cylinder', 'round', 'bush'])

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
      boxes.push({ x: e[12], z: e[14], c, s, hw, hd, base, top, surface, circular, mesh })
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
