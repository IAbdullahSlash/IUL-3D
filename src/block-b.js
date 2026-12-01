import {
  aisleAngles, balconyFloor, courtyardPalms, entryDoors, frontEdge, frontWing, panelDepth, panelRowSpacing,
  rearWings, solarRuns, stairPavilions, terrace, terraceBands, terraceReturns,
} from './block-b-layout.js'
import { roofFinish, solarRow } from './roof-details.js'
import { openEntryGlazing, passageFloor, wingWithPassages } from './block-details.js'

const plaster = '#eeeae0'
const white = '#f4f2eb'
// Royal blue trim, as repainted in the 2024 listing photograph and the reels.
const blue = '#3871c2'
const metal = '#bcbdb5'
const windowGlass = ['#344a54', '#485e67', '#3c515b', '#51646a']

// Front of the frame is +Z. Glazing sits behind jambs with a real reveal.
function sash(b, x, y, z, w, h, panes = 3, tint = windowGlass[0]) {
  b.box(x, y, z, w, h, 0.10, tint)
  for (let i = 0; i <= panes; i++)
    b.box(x + (i / panes - 0.5) * w, y, z + 0.08, 0.066, h + 0.08, 0.09, metal)
  for (const offset of [-0.5, 0.22, 0.5])
    b.box(x, y + h * offset, z + 0.09, w + 0.08, 0.072, 0.10, metal)
}

function fascia(face, width, base, depth, height) {
  face.box(0, base + height / 2, depth / 2, width, height, depth, white)
  face.box(0, base + 0.13, depth + 0.015, width, 0.09, 0.045, blue)
  face.box(0, base + height - 0.035, depth + 0.018, width, 0.07, 0.05, blue)
}

// A pointed arch over a window: a white panel with a pointed opening, a blue
// tympanum filling its head and the window below the springing line. The
// Justdial listing photograph and reel frames show this on both floors.
function archedBay(b, x, bottom, top, z, width, tint) {
  const h = top - bottom, spring = bottom + 0.62 * h
  b.box(x, (spring + top) / 2, z - 0.12, width * 0.82, top - spring, 0.08, blue)
  sash(b, x, (bottom + spring) / 2, z - 0.16, width * 0.78, spring - bottom - 0.06, 2, tint)
  b.part('pointedOpening', x, (bottom + top) / 2, z, width, h, 0.16, white)
  b.box(x, bottom - 0.05, z + 0.1, width * 0.86, 0.1, 0.32, white)
}

function condenser(b, x, y, z) {
  b.box(x, y, z, 0.8, 0.52, 0.43, '#cfcbc0')
  b.cylinder(x - 0.13, y, z + 0.228, 0.35, 0.05, 0.35, '#7f8987', 0, Math.PI / 2)
  for (const dy of [-0.10, 0, 0.10])
    b.box(x - 0.13, y + dy, z + 0.258, 0.32, 0.021, 0.024, '#b1b7b0')
}

function deck(b, w, d, h) {
  b.box(0, h - 0.12, 0, w + 0.18, 0.24, d + 0.18, '#b9b5a9')
  roofFinish(b, w - 0.42, d - 0.42, h + 0.022)
  for (const side of [-1, 1]) {
    b.box(0, h + 0.23, side * (d / 2 - 0.12), w, 0.46, 0.24, white)
    b.box(side * (w / 2 - 0.12), h + 0.23, 0, 0.24, 0.46, d, white)
  }
}

function teachingWall(b, width, height, floors) {
  const n = Math.max(1, Math.round(width / 4.1))
  const bay = width / n
  const rise = height / floors
  for (let f = 0; f < floors; f++) {
    b.box(0, f * rise + 0.55, 0.19, width, 1.1, 0.40, plaster)
    b.box(0, (f + 1) * rise - 0.29, 0.19, width, 0.58, 0.40, white)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * bay
      const w = bay - 0.72, h = rise - 1.68
      sash(b, x, f * rise + 1.1 + h / 2, 0.02, w, h, 3, windowGlass[(i + f) % 4])
      b.box(x - bay / 2 + 0.18, f * rise + rise / 2, 0.18, 0.36, rise, 0.46, white)
      b.box(x + bay / 2 - 0.18, f * rise + rise / 2, 0.18, 0.36, rise, 0.46, white)
    }
    b.box(0, (f + 1) * rise - 0.22, 0.41, width, 0.075, 0.08, blue)
  }
}

function teachingWing(root, { x, z, w, d, h }) {
  const b = root.at(x, z)
  b.box(0, 0.14, 0, w + 0.28, 0.28, d + 0.28, '#aea99d')
  b.box(0, h / 2, 0, w - 0.9, h, d - 0.9, plaster)
  const floors = h === frontWing.h ? 2 : 3
  for (const sign of [-1, 1]) {
    teachingWall(b.at(0, sign * (d / 2 - 0.43), sign > 0 ? 0 : Math.PI), w, h, floors)
    teachingWall(b.at(sign * (w / 2 - 0.43), 0, sign * Math.PI / 2), d, h, floors)
  }
  deck(b, w, d, h)
}

function solarRack(root, run) {
  const count = Math.max(1, Math.round(run.w / 1.44))
  for (let row = 0; row < run.rows; row++) {
    const z = run.z + (row + 0.5 - run.rows / 2) * panelRowSpacing
    solarRow(root.at(run.x, z), run.w, run.h, count, panelDepth, 0.19)
  }
}

function pavilion(root, { x, z, w, d, h, vents }) {
  const b = root.at(x, z)
  b.box(0, h + 1.23, -0.46, w, 2.46, d - 0.92, white)
  const front = b.at(0, d / 2)
  for (const side of [-1, 0, 1]) {
    const x = side * w * 0.303
    front.box(x, h + 1.12, -0.89, w * 0.265, 2.15, 0.09, '#344955')
    front.part('pointedOpening', x, h + 1.18, -0.10, w * 0.335, 2.36, 0.28, white)
    front.box(x, h + 2.26, 0.06, w * 0.28, 0.09, 0.49, blue, 0, 0.14)
  }
  b.box(0, h + 2.51, 0, w + 0.32, 0.20, d + 0.30, white)
  b.box(0, h + 2.63, 0, w - 0.16, 0.06, d - 0.16, '#b9b4a6')
  roofFinish(b, w - 0.24, d - 0.24, h + 2.68)
  // Two inclined plates form each hollow triangular ventilator.
  for (let i = 0; i < vents; i++) {
    const z = (i + 0.5 - vents / 2) * 1.54
    for (const side of [-1, 1])
      b.box(side * 0.30, h + 3.03, z, 0.95, 0.115, 0.96, white, 0, 0, -side * 0.92)
  }
}

function steppedTerrace(root) {
  const b = root.at(terrace.x, terrace.z)
  for (const { name, bottom, top, color } of terraceBands)
    b.part(name, 0, (top + bottom) / 2, 0, 1, top - bottom, 1, color)
  for (const {x, z, w, d, h} of terraceReturns) {
    const wing = root.at(x, z)
    wing.box(0, h / 2, 0, w, h, d, plaster)
    roofFinish(wing, w, d, h + 0.025)
    const inner = Math.sign(terrace.x - x)
    wing.box(inner * (w / 2 - 0.13), h + 0.29, 0, 0.26, 0.58, d, white)
    const wall = wing.at(inner * w / 2, 0, inner * Math.PI / 2)
    for (let f = 0; f < 3; f++) sash(wall, 0, 1.67 + f * 2.88, 0.03, d - 1, 1.48, 4)
  }
  for (const angle of aisleAngles) {
    const dx = terrace.rx * Math.cos(angle), dz = -terrace.rz * Math.sin(angle)
    const length = Math.hypot(dx, dz)
    const aisle = b.at(0, 0, Math.atan2(dx, dz))
    const run = 0.378 * length, rise = 1.82
    for (let i = 0; i < 14; i++) {
      const height = (i + 1) * rise / 14
      const z = length * 0.58 + (i + 0.5) * run / 14
      aisle.box(0, terrace.deck + height / 2, z, 1.72, height, run / 14 + 0.015, '#b5a998')
    }
    // The two white cheek walls pick out each opening on the upper tiers.
    const pitch = -Math.atan2(rise, run)
    for (const side of [-1, 1])
      aisle.box(side * 0.99, terrace.deck + rise * 0.70 + 0.31, length * 0.58 + run * 0.70,
        0.24, 0.66, Math.hypot(run, rise) * 0.56, white, 0, pitch)
  }
  // The reverse aerial shows glazing along the curved outer wall and across
  // the return below the inner opening.
  for (const [radius, inner] of [[1, false], [0.33, true]]) {
    const count = inner ? 8 : 24
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) * Math.PI / count
      const x = radius * terrace.rx * Math.cos(a), z = -radius * terrace.rz * Math.sin(a)
      const yaw = Math.atan2(Math.cos(a) / terrace.rx, -Math.sin(a) / terrace.rz)
      const wall = b.at(x, z, yaw + (inner ? Math.PI : 0))
      for (let f = 0; f < 3; f++)
        sash(wall, 0, 1.67 + f * 2.88, inner ? 0.12 : 0.035, inner ? 2.65 : 3.1, 1.48, 3, windowGlass[(i + f) % 4])
    }
  }
}

function courtyard(root, kit) {
  const b = root.at(5.8, 26.5)
  b.box(0, 0.11, 0, 32, 0.13, 20, '#bfb9a9')
  b.box(0, 0.19, 0, 28.5, 0.10, 16.5, '#8a9672')
  kit.layer('trees')
  for (const [x, z, h] of courtyardPalms) {
    const palm = root.at(x, z)
    palm.cylinder(0, h * 0.45, 0, 0.4, h * 0.9, 0.4, '#95866f')
    for (let i = 0; i < 4; i++)
      palm.cylinder(0, h * 0.55 + i * 0.09 * h, 0, 0.44, 0.095, 0.44, '#867d66')
    palm.part('bush', 0, h * 0.89, 0, 0.81, 0.85, 0.8, '#718050')
    for (let i = 0; i < 15; i++) {
      const yaw = i * 2.40 + x * 0.19
      const length = h * (0.34 + 0.08 * Math.sin(i * 2.2 + x))
      palm.part('palmFrond', 0, h * 0.90, 0, length, length, length,
        ['#416b48', '#62804a', '#557c4d'][i % 3], yaw, 0.29 * Math.cos(i * 1.7))
    }
  }
  kit.layer('buildings')
}

function frontage(root) {
  const { x, z, w, d, h } = frontWing
  const b = root.at(x, z), face = root.at(x, frontEdge)
  // A deep two-bay car porch occupies the east end. Its floor is level with
  // the paved apron. Each pedestrian doorway has its own short flight.
  b.box(0, 0.11, 0, w, 0.22, d, '#ada99e')
  const passageWidth = 3.3
  const passages = entryDoors.map(x => ({ x, width: passageWidth, head: balconyFloor }))
  wingWithPassages(face.at(0, -8), w, 4, .22, balconyFloor, plaster, passages)
  wingWithPassages(face.at(-5.45, -3.75), w - 10.9, 4.5, .22, balconyFloor, plaster,
    passages.map(gap => ({ ...gap, x: gap.x + 5.45 })))
  face.box(0, (h + balconyFloor) / 2, -(d + 0.98) / 2, w, h - balconyFloor, d - 0.98, plaster)
  face.box(0, balconyFloor - 0.17, -d / 2 + 0.15, w + 0.18, 0.34, d + 0.40, white)
  for (const side of [-1, 1]) {
    const end = b.at(side * w / 2, -1.3, side * Math.PI / 2)
    for (const dx of [-2.9, -0.8, 1.3, 3.4])
      sash(end, dx, 5.95, 0.04, 1.38, 2.0)
  }
  // The two lawn doors pass through to the documented palm courtyard.
  const rear = b.at(0, -d / 2, Math.PI)
  let left = -w / 2
  for (const x of [...entryDoors].reverse().map(x => -x)) {
    const right = x - passageWidth / 2
    teachingWall(rear.at((left + right) / 2, 0), right - left, h, 2)
    sash(rear, x, 5.99, 0.05, 2.6, 1.94, 3)
    left = x + passageWidth / 2
  }
  teachingWall(rear.at((left + w / 2) / 2, 0), w / 2 - left, h, 2)
  deck(b, w, d, h)

  const bay = w / 23
  for (let i = -11; i <= 11; i++) {
    const px = i * bay, centre = Math.abs(i) <= 3
    const width = centre ? 1.97 : 1.5
    const bottom = centre ? balconyFloor + 0.12 : balconyFloor + 0.78
    const top = h - 0.63
    face.box(px, (balconyFloor + bottom) / 2, -0.30, bay, bottom - balconyFloor, 1.0, white)
    face.box(px, (h + top) / 2, -0.30, bay, h - top, 1.0, white)
    const pier = (bay - width) / 2
    for (const side of [-1, 1])
      face.box(px + side * (bay - pier) / 2, (top + bottom) / 2, -0.30, pier, top - bottom, 1.0, white)
    if (centre) {
      // Balcony doors under wider pointed arches.
      face.box(px, (top + bottom) / 2, -0.63, width, top - bottom, 0.13, '#d3d3ca')
      archedBay(face, px, bottom, top, -0.42, width + 0.14, windowGlass[(i + 3) % 4])
    } else {
      archedBay(face, px, bottom, top, -0.3, width + 0.14, windowGlass[Math.abs(i) % 4])
    }
  }
  // Small setbacks articulate the end bays on both blue-and-white fascias.
  for (const [cx, width, projection] of [[-21.7, 7.2, 0.48], [0, 36.2, 0.28], [21.7, 7.2, 0.48]]) {
    fascia(face.at(cx, 0), width, h - 0.34, projection, 0.94)
    fascia(face.at(cx, 0), width, balconyFloor - 0.40, projection, 0.68)
  }

  // West glazed screen, central entrance doors and blue kick panels.
  sash(face, -21.35, 1.98, -0.26, 7.11, 3.48, 4, '#3e4b50')
  for (const px of [-16.6, -14.2, -11.8, -9.4, 8.1, 10.7, 13.1]) {
    archedBay(face, px, 0.95, 3.6, -1.3, 2.1, windowGlass[Math.round(px) & 3])
    face.box(px, 0.5, -1.33, 2.1, 0.8, 0.10, blue)
  }
  for (const px of [-24.95, -17.85, -10.2, -7.9, -1.1, 6.0, 9.8, 14.5, 20.0, 24.98])
    face.box(px, balconyFloor / 2, -0.23, 0.35, balconyFloor, 0.49, white)
  for (const px of entryDoors) {
    const passage = face.at(px, 0)
    openEntryGlazing(passage.at(0, -1.33), 3.1, .70, 2.72)
    passageFloor(passage, passageWidth, -7.9, -.31, .70)
    passageFloor(passage, passageWidth, -8.6, -7.9, .53)
    passageFloor(passage, passageWidth, -9.3, -8.6, .36)
    passageFloor(passage, passageWidth, -10.16, -9.3, .22)
    for (const z of [-3.3, -6.4]) passage.box(0, 3.92, z, .28, .06, 1.18, '#fff6d6')
    face.box(px, 0.42, -0.875, 3.36, 0.56, 1.19, '#b7afa3')
    for (let i = 0; i < 3; i++) {
      const top = 0.24 + (i + 1) * 0.15
      face.box(px, top / 2, 0.79 - i * 0.43, 3.42, top, 0.44, '#bbb4aa')
    }
  }
  const balcony = face.at(-0.6, 0), bw = 16.5, nose = 1.91
  balcony.box(0, balconyFloor, 0.54, bw, 0.31, 2.82, '#c2bcb0')
  balcony.box(0, balconyFloor - 0.06, nose, bw + 0.13, 0.36, 0.28, white)
  balcony.box(0, balconyFloor + 0.16, nose + 0.14, bw, 0.105, 0.055, blue)
  balcony.box(0, balconyFloor + 0.84, nose, bw + 0.18, 0.13, 0.38, white)
  for (const side of [-1, 1]) {
    balcony.box(side * (bw - 0.24) / 2, balconyFloor + 0.46, 0.94, 0.24, 0.78, nose, white)
    for (let i = 0; i < 9; i++) {
      const px = side * (3.12 + i * 0.60)
      balcony.box(px, balconyFloor + 0.50, nose, 0.44, 0.63, 0.25, white)
      balcony.box(px + side * 0.23, balconyFloor + 0.50, nose + 0.04, 0.036, 0.53, 0.10, blue)
    }
  }
  balcony.box(0, balconyFloor + 0.52, nose, 5.93, 0.68, 0.25, white)

  for (const px of [-22.4, -15.7, -11.2, -4.5, 4.5, 11.2])
    condenser(face, px, balconyFloor + 0.76, -0.10)
  for (const px of [-17.2, -15.9, -12.7, -8.0, -1.6, 0.1, 6.2, 8.3, 12.5, 13.7]) {
    face.cylinder(px, 0.42, 0.20, 0.43, 0.48, 0.43, '#996c55')
    face.part('bush', px, 0.91, 0.20, 0.65, 0.85 + Math.abs(px % 0.45), 0.59, '#547447')
  }
  // Flowering hedge bed between the apron and the avenue, open at both stairs,
  // with the IUL letter sculpture before the central bays (listing photograph).
  for (let i = 0; i < 26; i++) {
    const px = (i + 0.5) * w / 26 - w / 2
    if (entryDoors.some(door => Math.abs(px - door) < 2.4)) continue
    face.box(px, 0.2, 4.15, w / 26, 0.2, 1.3, '#7a5f48')
    face.part('bush', px, 0.62, 4.15, w / 26 + 0.15, 0.65, 1.15, '#4f7443')
    for (const dx of [-0.5, 0.2, 0.6]) face.part('bush', px + dx, 0.98, 4.1 + dx * 0.4, 0.32, 0.18, 0.32, i % 3 ? '#b8323b' : '#d0485a')
  }
  const iul = face.at(-0.6, 3.15)
  iul.box(-1.15, 1.05, 0, 0.42, 2.1, 0.42, '#2a2e33')
  iul.cylinder(-1.15, 2.45, 0, 0.62, 0.62, 0.62, '#d2b45c')
  for (const side of [-1, 1]) iul.box(side * 0.52, 1.05, 0, 0.34, 2.1, 0.42, '#2c5fbd')
  iul.box(0, 0.17, 0, 1.38, 0.34, 0.42, '#2c5fbd')
  iul.box(1.2, 1.05, 0, 0.34, 2.1, 0.42, '#2a2e33')
  iul.box(1.52, 0.17, 0, 0.82, 0.34, 0.42, '#2a2e33')
  iul.box(0, 0.08, 0, 3.6, 0.16, 0.9, '#d8d4c8')
  // Discrete paving slabs keep the threshold and two stair flights visible.
  face.box(0, 0.11, 1.59, w + 0.2, 0.18, 4.0, '#a79f91')
  const slabs = 28, slabWidth = w / slabs
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < slabs; i++)
      face.box((i + 0.5 - slabs / 2) * slabWidth, 0.209, -0.04 + row * 1.29,
        slabWidth - 0.04, 0.035, 1.255, (i + row) % 4 ? '#c7c0b3' : '#bdb6a9')
}

export function buildBlockB(root, kit) {
  rearWings.forEach(wing => teachingWing(root, wing))
  steppedTerrace(root)
  frontage(root)
  solarRuns.forEach(run => solarRack(root, run))
  stairPavilions.forEach(p => pavilion(root, p))
  const inside = root.at(frontWing.x, frontWing.z - frontWing.d / 2, Math.PI)
  for (const x of [-18.1, -12, 7.4, 15.5]) condenser(inside, x, frontWing.h + 0.54, -0.44)
  courtyard(root, kit)
}
