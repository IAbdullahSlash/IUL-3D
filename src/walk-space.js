import { Matrix4 } from 'three'
import { terraceArc, terraceBands } from './block-b-layout.js'
import { siteGroundY as groundLevel } from './campus-site.js'

export const footRadius = 0.28
const bodyHeight = 1.69
const stepHeight = 0.42
const epsilon = 0.001
const cellSize = 7

function nearEdge(x, z, ax, az, bx, bz, radius) {
  const dx = bx - ax, dz = bz - az
  const length = dx * dx + dz * dz
  const q = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0
  return (x - ax - q * dx) ** 2 + (z - az - q * dz) ** 2 < radius * radius
}

function hitsRing(ring, x, z, radius) {
  let inside = false
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length]
    if (radius && nearEdge(x, z, ax, az, bx, bz, radius)) return true
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) inside = !inside
  }
  return inside
}

function hitsBox(box, x, z, radius) {
  const dx = x - box.x, dz = z - box.z
  const u = Math.max(0, Math.abs(box.c * dx - box.s * dz) - box.hw)
  const v = Math.max(0, Math.abs(box.s * dx + box.c * dz) - box.hd)
  return u * u + v * v <= radius * radius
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
  for (const ring of footprints) {
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1])
    add({ ring, base: groundLevel, top: Infinity },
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
  const inside = (x, z, radius) =>
    boundary.every(edge => (x - edge.x) * edge.nx + (z - edge.z) * edge.nz >= radius)
  const near = (x, z) => cells.get(key(x, z)) ?? []

  function floorAt(x, z, ceiling) {
    let height = groundLevel
    for (const solid of near(x, z)) {
      if (solid.surface && solid.mesh?.visible !== false && solid.top > height &&
        solid.top <= ceiling && hitsBox(solid, x, z, 0.07)) height = solid.top
    }
    return height
  }

  function clear(x, y, z, radius = footRadius, height = bodyHeight, stepCeiling = y) {
    if (!inside(x, z, radius) || y < groundLevel - epsilon) return false
    for (const solid of near(x, z)) {
      if (solid.mesh?.visible === false || solid.top <= y + epsilon || solid.base >= y + height) continue
      if (solid.surface && solid.top <= stepCeiling) continue
      if (solid.ring ? hitsRing(solid.ring, x, z, radius) : hitsBox(solid, x, z, radius)) return false
    }
    return true
  }

  function spawn([x, z], maxRadius = 6) {
    const check = (px, pz) => {
      const y = floorAt(px, pz, 0.85)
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

  function advance(position, dx, dz, dt, hop) {
    if (hop && position.grounded) {
      position.velocity = 4
      position.grounded = false
    }
    const reach = position.y + (position.grounded ? stepHeight : epsilon)
    const move = (x, z) => {
      const y = Math.max(position.y, floorAt(x, z, reach))
      if (!clear(x, y, z, footRadius, bodyHeight, reach)) return false
      position.x = x
      position.y = y
      position.z = z
      return true
    }
    if ((dx || dz) && !move(position.x + dx, position.z + dz)) {
      if (dx) move(position.x + dx, position.z)
      if (dz) move(position.x, position.z + dz)
    }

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
      if (base > 7.5 || top <= groundLevel + 0.02) continue
      const yaw = Math.atan2(e[8], e[10])
      const c = Math.cos(yaw), s = Math.sin(yaw)
      const hw = [0, 4, 8].reduce((sum, n) => sum + Math.abs(c * e[n] - s * e[n + 2]), 0) / 2
      const hd = [0, 4, 8].reduce((sum, n) => sum + Math.abs(s * e[n] + c * e[n + 2]), 0) / 2
      const level = Math.abs(e[1]) + Math.abs(e[9]) < 0.06
      const hasFooting = hw >= 0.12 && hd >= 0.12
      const surface = level && hasFooting && layer !== 'trees' && shape !== 'bush'
      // Painted lines and shallow paving seams are flush with the walking surface.
      // Step nosings and other low trim strips (no footing, a few cm tall, below
      // knee height) sit on walkable treads and must not block a step up.
      const lowTrim = level && !hasFooting && top - base < 0.08 && base < groundLevel + 0.9
      if ((layer === 'terrain' && !surface) || (level && !hasFooting && top < 0.35 && top - base < 0.04) || lowTrim) continue
      boxes.push({ x: e[12], z: e[14], c, s, hw, hd, base, top, surface, mesh })
    }
  }
  // Block B's curved terrace is an extruded outline, unlike the slab boxes.
  const c = Math.cos(blockB.rotation), s = Math.sin(blockB.rotation)
  const { outer, inner, sweeps } = terraceBands[0]
  const terrace = [...terraceArc(outer, sweeps[0]), ...terraceArc(inner, sweeps[0]).reverse()]
    .map(([x, z]) => [blockB.x + c * x + s * z, blockB.z - s * x + c * z])
  return createWalkSpace(outline, boxes, [...context, terrace])
}

export function walkDelta(yaw, forward, side, distance) {
  const factor = distance / Math.max(1, Math.hypot(forward, side))
  const s = Math.sin(yaw), c = Math.cos(yaw)
  return [(s * forward + c * side) * factor, (-c * forward + s * side) * factor]
}
