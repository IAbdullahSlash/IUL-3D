import { buildBlockB } from './block-b.js'
import { buildBlockD } from './block-d.js'
import { buildHospital, buildMedical, buildOutpatient } from './clinical-buildings.js'
import { buildLibrary } from './library-building.js'
import { buildBlockA, buildBlockE, buildBlockF, buildBlockN } from './teaching-blocks.js'
import { buildBarrelHall, buildHostel } from './hostels.js'
import { buildGym, buildLaundry } from './service-buildings.js'
import { buildAdminBlock } from './admin-block.js'
import { barrelHall, boysHall4, boysHostelNorth, boysHostelSouth, girlsHostel, girlsOldHostel } from './hostel-layouts.js'

const hostelLayouts = {
  'boys-hostel-south': boysHostelSouth, 'boys-hostel-north': boysHostelNorth,
  'boys-hall-4': boysHall4, 'girls-hostel': girlsHostel, 'girls-old-hostel': girlsOldHostel,
}

// Facades are constructed in building-local metres. Each frame's +z points
// out of its elevation. The model kit applies the mapped building bearing.
function basis(part, x = 0, z = 0, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const emit = (
    shape,
    px,
    y,
    pz,
    w,
    h,
    d,
    color,
    angle = 0,
    pitch = 0,
    roll = 0,
  ) =>
    part(
      shape,
      x + c * px + s * pz,
      y,
      z - s * px + c * pz,
      w,
      h,
      d,
      color,
      yaw + angle,
      pitch,
      roll,
    )
  return {
    part: emit,
    box: (...args) => emit('box', ...args),
    cylinder: (...args) => emit('cylinder', ...args),
    at: (dx, dz, angle = 0) => basis(emit, dx, dz, angle),
  }
}

export function landmarkBuilding(kit, p) {
  const b = basis(kit.part, p.x, p.z)
  switch (p.id) {
    case 'block-a':
      buildBlockA(b, p)
      break
    case 'block-b':
      buildBlockB(b, kit)
      break
    case 'block-d':
      buildBlockD(b)
      break
    case 'block-e':
      buildBlockE(b)
      break
    case 'block-n':
      buildBlockN(b)
      break
    case 'library':
      buildLibrary(b, p, kit)
      break
    case 'block-f':
      buildBlockF(b)
      break
    case 'medical':
      buildMedical(b)
      break
    case 'hospital':
      buildHospital(b)
      break
    case 'opd':
      buildOutpatient(b, kit, p)
      break
    case 'admin-block':
      buildAdminBlock(b)
      break
    case 'laundry':
      buildLaundry(b)
      break
    case 'gym':
      buildGym(b, p)
      break
    case 'barrel-hall':
      buildBarrelHall(b, barrelHall)
      break
    default:
      if (!hostelLayouts[p.id]) return false
      buildHostel(b, hostelLayouts[p.id])
  }
  return true
}
