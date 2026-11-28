import { buildBlockB } from './block-b.js'
import { buildBlockD } from './block-d.js'
import { buildLibrary } from './library-building.js'
import { buildBlockA, buildBlockE, buildBlockF, buildBlockN } from './teaching-blocks.js'

// Facades are constructed in building-local metres. Each frame's +z points
// out of its elevation. The model kit applies the mapped building bearing.
const stucco = '#eeeae1'
const white = '#f2f0e9'
const concrete = '#b6b7b1'
const frame = '#d3d5ce'
const glass = '#586e76'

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

function roofDeck(b, w, d, h, wall = white) {
  b.box(0, h + 0.12, 0, w + 0.5, 0.24, d + 0.5, concrete)
  for (const s of [-1, 1]) {
    b.box(0, h + 0.44, (s * d) / 2, w + 0.34, 0.62, 0.3, wall)
    b.box((s * w) / 2, h + 0.44, 0, 0.3, 0.62, d + 0.34, wall)
    b.box(0, h + 0.8, (s * d) / 2, w + 0.56, 0.14, 0.48, '#dddcd2')
    b.box((s * w) / 2, h + 0.8, 0, 0.48, 0.14, d + 0.56, '#dddcd2')
  }
}

function elevation(b, w, d, side) {
  return [
    () => b.at(0, d / 2),
    () => b.at(w / 2, 0, Math.PI / 2),
    () => b.at(0, -d / 2, Math.PI),
    () => b.at(-w / 2, 0, -Math.PI / 2),
  ][side]()
}

function windows(b, w, floor, floors) {
  const n = Math.max(1, Math.floor((w - 1.3) / 3.3))
  const bay = (w - 1.3) / n
  for (let level = 0; level < floors; level++) {
    const y = (level + 0.55) * floor
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * bay
      const width = Math.min(2.5, bay * 0.68),
        height = floor * 0.51
      b.box(x, y, 0.06, width + 0.26, height + 0.22, 0.15, '#d0d4cd')
      b.box(x, y, 0.16, width, height, 0.08, i % 3 === 1 ? '#859b9f' : glass)
      b.box(x, y, 0.23, 0.09, height, 0.08, frame)
      b.box(x, y + 0.18 * height, 0.24, width, 0.075, 0.08, frame)
      b.box(x, y - height / 2, 0.27, width + 0.38, 0.12, 0.48, '#d8d9cd')
    }
  }
}

function wing(b, w, d, h, options = {}) {
  const { floors = 3, blank = [], wall = stucco } = options
  b.box(0, 0.15, 0, w + 0.45, 0.3, d + 0.45, '#aaa9a0')
  b.box(0, h / 2, 0, w, h, d, wall)
  for (let f = 1; f < floors; f++)
    b.box(0, (f * h) / floors, 0, w + 0.19, 0.16, d + 0.19, '#d1d3c9')
  for (let side = 0; side < 4; side++) {
    if (!blank.includes(side))
      windows(
        elevation(b, w, d, side),
        side % 2 ? d : w,
        h / floors,
        floors,
      )
  }
  roofDeck(b, w, d, h, wall)
}

function steps(b, width, y = 0.62) {
  for (let i = 0; i < 4; i++) {
    const h = (y * (i + 1)) / 4
    b.box(0, h / 2, 2 - i * 0.43, width + 0.1, h, 0.47, '#b9b4a8')
  }
  b.box(0, y / 2, 0.3, width, y, 0.68, '#c3bdaf')
}

function clinicalBlock(b, p) {
  const { w, d, h } = p
  const hospital = p.id === 'hospital',
    mainDepth = hospital ? d * 0.74 : d * 0.67
  const base = b.at(0, -(d - mainDepth) / 2),
    floors = Math.max(4, Math.round(h / 4.15))
  const wall = hospital ? '#e1d5ba' : '#e3d6b8',
    fascia = '#9a806c'
  wing(base, w, mainDepth, h, { floors, wall, blank: [0] })
  const annexW = w * (hospital ? 0.72 : 0.75),
    annexD = d - mainDepth
  const annex = b.at(hospital ? w * 0.09 : 0, d / 2 - annexD / 2)
  wing(annex, annexW, annexD, h - 1.15, { floors, wall, blank: [2] })
  for (let i = 1; i <= floors; i++) {
    const y = (i * h) / floors
    base.box(0, y - 0.24, 0, w + 1.68, 0.61, mainDepth + 1.55, fascia)
    base.box(0, y + 0.1, 0, w + 1.8, 0.16, mainDepth + 1.64, '#c5b2a0')
    annex.box(
      0,
      (i * (h - 1.15)) / floors - 0.24,
      0,
      annexW + 1.38,
      0.59,
      annexD + 1.2,
      fascia,
    )
  }
  const core = b.at(-w * 0.29, -d * 0.3)
  core.box(0, h + 1.63, 0, w * 0.19, 3.25, d * 0.22, '#d5cab7')
  roofDeck(core, w * 0.19, d * 0.22, h + 3.25, '#d3c9b8')
  for (let i = 0; i < 3; i++) {
    const unit = b.at(w * 0.24 + i * 2.8, -d * 0.23)
    unit.box(0, h + 1.06, 0, 2.46, 1.52, 3.25, '#bcc1b5')
    for (const z of [-0.74, 0.74])
      unit.cylinder(0, h + 1.87, z, 1.2, 0.13, 1.2, '#808985')
  }
  const entry = b.at(w * 0.1, d / 2)
  entry.box(0, 4.09, 2.5, w * 0.19, 0.48, 5.3, '#b39981')
  for (const s of [-1, 1])
    entry.box(s * w * 0.085, 2, 4.9, 0.57, 4, 0.57, '#bbb7a9')
  steps(entry, w * 0.13, 0.49)
  if (hospital) {
    // Rooftop sign frame from the field panorama. Its exact roof bay is modeled.
    const signZ = d * 0.24 - 1
    for (const x of [-27, -16, -5, 6, 17, 28])
      b.box(x, h + 1.53, signZ, 0.13, 3.04, 0.13, '#859298')
    for (const y of [h + 1.28, h + 2.61])
      b.box(0, y, signZ, 57.2, 0.11, 0.12, '#859298')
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
    case 'hospital':
      clinicalBlock(b, p)
      break
    default:
      return false
  }
  return true
}
