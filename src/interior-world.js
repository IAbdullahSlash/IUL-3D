import {
  CORRIDORS,
  COUNSELLING_HALL,
  COUNSELLING_PASSAGE,
  COURTYARD_BOUNDS,
  ELEVATED_GALLERY,
  INTERIOR_DIMS,
  RECEPTION_AREA,
  SECONDARY_ROOMS,
  TIERED_CLASSROOM,
  getBlockBPortals,
} from './block-b-interior-layout.js'
import { buildBlockBInteriorScene } from './block-b-interior.js'
import { createBlockBRouter } from './block-b-navigation.js'

export function isPointInOrientedRect(x, z, [cx, cz], halfW, halfD, rotation) {
  const dx = x - cx
  const dz = z - cz
  const c = Math.cos(rotation)
  const s = Math.sin(rotation)
  const u = c * dx - s * dz
  const v = s * dx + c * dz
  return Math.abs(u) <= halfW && Math.abs(v) <= halfD
}

export function blockBZoneLabel(pose) {
  if (!pose) return 'Academic Block B'
  const { x, y, z } = pose
  if (y >= INTERIOR_DIMS.floorHeight - 0.6) {
    if (z <= ELEVATED_GALLERY.z1) return 'Level 1 · Elevated Gallery'
    if (x <= TIERED_CLASSROOM.x1) return 'Level 1 · Tiered Lecture Hall (B117)'
    if (x >= SECONDARY_ROOMS.B139.x0 && z <= SECONDARY_ROOMS.B139.z1) return 'Level 1 · CSE Lab 1 (B139)'
    if (x >= SECONDARY_ROOMS.B115.x0) return 'Level 1 · Smart Classroom (B115)'
    return 'Level 1 · Courtyard Gallery'
  }
  if (y > 0.35) return 'Courtyard Staircase'
  if (x >= COUNSELLING_HALL.x0 && z >= COUNSELLING_HALL.z0) return 'Ground Floor · Counselling Hall'
  if (x > RECEPTION_AREA.x1 && z >= COUNSELLING_PASSAGE.z0 && z <= COUNSELLING_PASSAGE.z1) {
    return 'Ground Floor · Path to Counselling Hall'
  }
  if (z > CORRIDORS.south.z1) return 'Ground Floor · Reception Area'
  if (x <= SECONDARY_ROOMS.B017.x1 && z <= SECONDARY_ROOMS.B017.z1) return 'Ground Floor · Smart Classroom (B017)'
  if (x >= SECONDARY_ROOMS.B008.x0 && z <= SECONDARY_ROOMS.B008.z1) return 'Ground Floor · Classroom (B008)'
  if (x >= SECONDARY_ROOMS.B009.x0 && z <= SECONDARY_ROOMS.B009.z1) return 'Ground Floor · Classroom (B009)'
  if (Math.abs(x) <= COURTYARD_BOUNDS.x1 && Math.abs(z) <= COURTYARD_BOUNDS.z1) {
    return 'Ground Floor · Central Courtyard'
  }
  if (z >= COURTYARD_BOUNDS.z1) return 'Ground Floor · Covered Corridor'
  return 'Ground Floor · Interior Corridor'
}

export function createBlockBInteriorWorld() {
  const portals = getBlockBPortals()
  // The front doors are the only way in and out. The side door by Yuba Coffee
  // is kept shut (site owner, December 2026): it is drawn, but not a portal.
  const entries = portals
  let built = null, navigation = null
  let active = false

  async function ensureLoaded() {
    if (!built) built = buildBlockBInteriorScene()
    return built
  }

  function checkExteriorEntry(pose) {
    if (!pose) return null
    for (const portal of entries) {
      const ext = portal.exterior
      if (pose.y < ext.triggerMinY || pose.y > ext.triggerMaxY) continue
      if (isPointInOrientedRect(pose.x, pose.z, ext.triggerCenter, ext.triggerHalfWidth, ext.triggerHalfDepth, ext.rotation)) {
        return portal
      }
    }
    return null
  }

  function checkInteriorExit(pose) {
    if (!pose) return null
    for (const portal of portals) {
      const box = portal.interior.exitTrigger
      if (
        pose.x >= box.x0 &&
        pose.x <= box.x1 &&
        pose.z >= box.z0 &&
        pose.z <= box.z1 &&
        pose.y >= box.y0 &&
        pose.y <= box.y1
      ) {
        return portal
      }
    }
    return null
  }

  return {
    portals,
    get navigation() {
      built ??= buildBlockBInteriorScene()
      return navigation ??= createBlockBRouter(built.space)
    },
    get active() {
      return active
    },
    get scene() {
      return built?.scene ?? null
    },
    get space() {
      return built?.space ?? null
    },
    async activate() {
      const instance = await ensureLoaded()
      active = true
      return instance
    },
    /** Activates the interior at once, building it if need be, for a start that cannot wait (a saved view). */
    activateNow() {
      if (!built) built = buildBlockBInteriorScene()
      active = true
      return built
    },
    deactivate() {
      active = false
    },
    update(dt) {
      if (active && built) built.update(dt)
    },
    checkExteriorEntry,
    checkInteriorExit,
    zoneLabel: blockBZoneLabel,
    dispose() {
      active = false
      built?.dispose()
      built = navigation = null
    },
  }
}
