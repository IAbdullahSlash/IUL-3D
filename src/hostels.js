import { openEntryGlazing, passageFloor, roofSlab, wingWithPassages, wingWithVestibule } from './block-details.js'
import { solarRow } from './roof-details.js'
import { hostelPorchDepth } from './hostel-layouts.js'

// White rendered walls with sky-blue bands and diamond tiles, as in the Commons
// photographs of the boys' and girls' hostels (Iumanager, CC BY 3.0).
const white = '#f3f2ec'
const shade = '#e3e3dc'
const blue = '#3d7fc1'
const tile = '#5c9ad3'
const glass = '#5e7883'
// The university's Boys Hostel photograph shows mid-blue domes; reel aerials tint
// them turquoise, which is treated as colour grading.
const domeBlue = '#3a83c6'
const domeRib = ['#4a8fcf', '#3f82c3']

// Wall treatments. The Girls Hostel photographs on the university's hostel page
// show cream walls, maroon recessed bays with arched windows and green glass.
const styles = {
  boys: { wall: white, band: blue, glass, frame: shade, tiles: true, bay: null },
  girls: { wall: '#efe2b4', band: null, glass: '#5d9470', frame: '#f7efd2', tiles: false, bay: '#963a3a' },
}
const floorHeight = 3.3

const inside = (wings, self, x, z) => wings.some(o => o !== self &&
  Math.abs(x - o.x) < o.w / 2 + 0.3 && Math.abs(z - o.z) < o.d / 2 + 0.3)

function faces(wing) {
  const { x, z, w, d } = wing
  return [
    { span: w, yaw: 0, at: t => [x + t, z + d / 2] },
    { span: w, yaw: Math.PI, at: t => [x - t, z - d / 2] },
    { span: d, yaw: Math.PI / 2, at: t => [x + w / 2, z - t] },
    { span: d, yaw: -Math.PI / 2, at: t => [x - w / 2, z + t] },
  ]
}

function outward(face, distance) {
  return [Math.sin(face.yaw) * distance, Math.cos(face.yaw) * distance]
}

function hostelWing(b, wing, wings, solar, style, lobby) {
  const { x, z, w, d, floors } = wing
  const top = floors * floorHeight + 0.3
  b.box(x, 0.15, z, w + 0.5, 0.3, d + 0.5, '#bdb8aa')
  if (lobby) wingWithVestibule(b.at(x, z), w, d, .15, top + .15, style.wall, lobby)
  else b.box(x, top / 2 + 0.15, z, w, top, d, style.wall)
  if (style.band) for (let f = 1; f <= floors; f++) b.box(x, 0.3 + f * floorHeight - 0.08, z, w + 0.22, 0.26, d + 0.22, style.band)
  for (const face of faces(wing)) {
    const bays = Math.max(1, Math.round(face.span / 3.4))
    const pitch = face.span / bays
    const [ox, oz] = outward(face, 0.06)
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) * pitch - face.span / 2
      const [px, pz] = face.at(t)
      if (inside(wings, wing, px - ox * 8, pz - oz * 8)) continue
      // Every fourth bay is a full-height maroon recess with arched windows.
      const atEntrance = lobby && face.yaw === 0 && Math.abs(t - lobby.x) < (lobby.width + pitch) / 2
      const recess = style.bay && i % 4 === 2 && !atEntrance
      if (recess) b.box(px + ox, top / 2 + 0.15, pz + oz, pitch * 0.92, top - 0.3, 0.1, style.bay, face.yaw)
      for (let f = 0; f < floors; f++) {
        if (!f && atEntrance) continue
        const y = 0.3 + f * floorHeight + 1.55
        if (recess) {
          b.part('pointedOpening', px + ox * 2, y, pz + oz * 2, pitch * 0.4, 1.9, 0.08, style.glass, face.yaw)
          continue
        }
        b.box(px + ox, y, pz + oz, pitch * 0.5 + 0.3, 1.75, 0.1, style.frame, face.yaw)
        b.box(px + ox * 2, y, pz + oz * 2, pitch * 0.5, 1.5, 0.08, style.glass, face.yaw)
        b.box(px + ox * 3, y - 0.82, pz + oz * 3, pitch * 0.5 + 0.4, 0.1, 0.3, style.wall, face.yaw)
      }
    }
    // Parapet, with a running band of blue diamond tiles on the boys' hostels.
    const [mx, mz] = face.at(0)
    b.box(mx + ox, top + 0.7, mz + oz, face.span + 0.3, 1.1, 0.3, style.wall, face.yaw)
    if (!style.tiles) continue
    const tiles = Math.floor(face.span / 1.5)
    for (let i = 0; i < tiles; i++) {
      const [px, pz] = face.at((i + 0.5) * face.span / tiles - face.span / 2)
      if (inside(wings, wing, px - ox * 8, pz - oz * 8)) continue
      b.box(px + ox * 4, top + 0.7, pz + oz * 4, 0.42, 0.42, 0.06, tile, face.yaw, 0, Math.PI / 4)
    }
  }
  roofSlab(b.at(x, z), w - 0.3, d - 0.3, top + 0.15)
  if (solar && wing.w >= 9 && wing.d >= 9) rooftopSolar(b, wing, top + 0.15)
}

// Tilted panel tables run along each wing roof in the reel aerials.
function rooftopSolar(b, { x, z, w, d }, deck) {
  const along = w >= d, length = along ? w : d, span = along ? d : w
  const segments = Math.max(1, Math.floor((length - 4) / 15))
  const seg = (length - 4) / segments - 2.4
  const rows = Math.max(1, Math.floor((span - 3) / 3.6))
  for (let i = 0; i < segments; i++) for (let r = 0; r < rows; r++) {
    const t = (i + 0.5) * (length - 4) / segments - (length - 4) / 2
    const o = (r + 0.5) * (span - 3) / rows - (span - 3) / 2
    const at = along ? b.at(x + t, z + o) : b.at(x + o, z + t, Math.PI / 2)
    solarRow(at, seg, deck, Math.max(2, Math.round(seg / 1.1)), 1.9, 0.19)
  }
}

function roundTower(b, x, z, floors, r = 3.2) {
  const h = floors * floorHeight + 3.4
  b.part('round', x, h / 2, z, r * 2, h, r * 2, white)
  for (let f = 1; f <= floors; f++) b.part('round', x, 0.3 + f * floorHeight - 0.08, z, r * 2 + 0.24, 0.24, r * 2 + 0.24, blue)
  for (let f = 0; f < floors; f++) for (let j = 0; j < 4; j++) {
    const a = j * Math.PI / 2 + Math.PI / 4
    b.box(x + Math.sin(a) * r, 0.3 + f * floorHeight + 1.6, z + Math.cos(a) * r, 0.5, 1.3, 0.12, glass, a)
  }
  b.part('round', x, h + 0.25, z, r * 2 + 0.7, 0.5, r * 2 + 0.7, shade)
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6
    b.box(x + Math.sin(a) * (r + 0.2), h + 0.85, z + Math.cos(a) * (r + 0.2), 0.7, 0.7, 0.3, white, a)
  }
  b.part('round', x, h + 0.9, z, r * 1.5, 1.2, r * 1.5, white)
  b.part('dome', x, h + 1.5, z, r * 1.55, r * 1.05, r * 1.55, domeBlue)
  b.cylinder(x, h + 1.5 + r * 0.55, z, 0.14, 1.3, 0.14, '#c9b46a')
}

// Scalloped "lotus" dome over an arcaded drum, the hostels' signature feature.
function ribbedDome(b, { x, z, r }, base) {
  const drum = 4.2
  b.part('round', x, base + drum / 2, z, r * 2 + 0.6, drum, r * 2 + 0.6, white)
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6
    b.part('pointedOpening', x + Math.sin(a) * (r + 0.32), base + drum * 0.5, z + Math.cos(a) * (r + 0.32), 1.3, 2.2, 0.25, glass, a)
  }
  b.part('round', x, base + drum + 0.2, z, r * 2 + 1.2, 0.4, r * 2 + 1.2, '#e8ecef')
  const spring = base + drum + 0.35
  b.part('dome', x, spring, z, r * 2, r * 1.3, r * 2, domeBlue)
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6 + Math.PI / 12
    b.part('dome', x + Math.sin(a) * r * 0.66, spring, z + Math.cos(a) * r * 0.66, r * 0.78, r * 1.02, r * 0.78, domeRib[j % 2], a)
  }
  b.part('round', x, spring + r * 1.3, z, 1.3, 0.5, 1.3, white)
  b.cylinder(x, spring + r * 1.3 + 1.1, z, 0.18, 2.1, 0.18, '#c9b46a')
  b.part('crown', x, spring + r * 1.3 + 2.25, z, 0.55, 0.55, 0.55, '#d8c27a')
}

// Raised entrance tower one storey above the wings, with dark arched openings
// stacked up its outer face as in the reel aerials. Returns the drum's base height.
function domeTower(b, { x, z, r, face = 1 }, host, floors) {
  const levels = floors + 1, top = levels * floorHeight + 0.3
  const w = r * 2 + 2.6, d = (host ? host.d : 12) + 1.6
  b.box(x, top / 2 + 0.15, z, w, top, d, white)
  for (let f = 1; f <= levels; f++) b.box(x, 0.3 + f * floorHeight - 0.08, z, w + 0.22, 0.26, d + 0.22, blue)
  const front = z + face * (d / 2 + 0.06), yaw = face > 0 ? 0 : Math.PI
  for (let f = 0; f < levels; f++) {
    const y = 0.3 + f * floorHeight + 1.55
    b.part('pointedOpening', x, y, front, 2.4, 2.5, 0.12, '#24333a', yaw)
    for (const side of [-1, 1]) b.box(x + side * (w / 2 - 1.6), y, front, 1.1, 1.5, 0.1, glass, yaw)
    // Each arched loggia above the doorway has a balcony slab and white railing.
    if (f > 0) {
      b.box(x, y - 1.5, front + face * 0.55, 4.2, 0.18, 1.1, white, yaw)
      b.box(x, y - 0.95, front + face * 1.05, 4.2, 0.9, 0.1, shade, yaw)
    }
  }
  // Blue nameboard over the doorway, as in the university's Boys Hostel photograph.
  b.box(x, floorHeight + 0.55, front + face * 0.2, 6.4, 0.9, 0.16, '#2c5f9e', yaw)
  b.box(x, floorHeight + 0.55, front + face * 0.3, 5.4, 0.42, 0.04, '#f2f4f6', yaw)
  for (const side of [-1, 1]) b.box(x + side * 2.1, top / 2 + 0.15, front + face * 0.12, 0.5, top, 0.3, shade, yaw)
  b.box(x, top + 0.45, z, w + 0.6, 0.6, d + 0.6, shade)
  return top + 0.75
}

// Boys Hostel entrance porch from 2026 campus reels (a HALL 1 board): a square
// white porch with blue-striped corner pilasters, a pointed archway into a pale
// green hall, a blue diamond tile either side, a small navy hall board and a
// slotted parapet with a blue top line.
function entrancePortico(b, [x, z], floors) {
  const h = floorHeight + 1.4, w = 7.6, dep = hostelPorchDepth, fz = z + dep
  b.box(x, 0.18, z + dep / 2 + 1, w + 2, 0.36, dep + 3, '#c8c2b3')
  // Side walls and back lining.
  for (const side of [-1, 1]) b.box(x + side * (w / 2 - 0.35), h / 2, z + dep / 2, 0.7, h, dep, white)
  b.box(x, h / 2, z + 0.15, w - 1.4, h, 0.2, '#cfe3d5')
  b.box(x, 0.4, z + dep / 2, w - 1.4, 0.06, dep - 0.6, '#d9d6cc')
  // Front face with the pointed archway.
  b.part('pointedOpening', x, (h - 0.2) / 2, fz, w, h - 0.2, 0.5, white)
  b.box(x, h - 0.05, z + dep / 2, w + 0.2, 0.3, dep + 0.2, white)
  for (const side of [-1, 1]) {
    const px = x + side * (w / 2 + 0.05)
    b.box(px, h / 2, fz, 0.5, h, 0.55, white)
    b.box(px, h / 2, fz + 0.29, 0.14, h, 0.03, blue)
    b.box(px + side * 0.29, h / 2, fz - 0.2, 0.03, h, 0.14, blue)
    // Blue diamond tile beside the arch.
    b.box(x + side * 2.95, h * 0.62, fz + 0.27, 0.62, 0.62, 0.04, blue, 0, 0, Math.PI / 4)
    b.box(x + side * 2.95, h * 0.62, fz + 0.29, 0.34, 0.34, 0.03, '#f5f4ee', 0, 0, Math.PI / 4)
  }
  // Navy hall board above the arch.
  b.box(x, h - 0.75, fz + 0.27, 1.5, 0.42, 0.05, '#1f3463')
  b.box(x, h - 0.75, fz + 0.3, 1.0, 0.1, 0.02, '#f2f2ee')
  // Slotted parapet with a blue top line.
  const top = h + 0.1
  b.box(x, top + 0.45, fz, w + 0.6, 0.9, 0.3, white)
  for (let i = 0; i < 9; i++) b.box(x - (w - 0.8) / 2 + i * (w - 0.8) / 8, top + 0.42, fz + 0.16, 0.18, 0.5, 0.03, '#46505a')
  b.box(x, top + 0.92, fz, w + 0.7, 0.1, 0.36, blue)
  b.box(x, top + 0.45, z + 0.1, w + 0.6, 0.9, 0.3, white)
  for (const side of [-1, 1]) b.box(x + side * (w / 2 + 0.15), top + 0.45, z + dep / 2, 0.3, 0.9, dep, white)
}

function stairDrum(b, x, z, floors, style = styles.boys) {
  const h = floors * floorHeight + 1.2, r = 4.2
  for (let f = 0; f < floors; f++) {
    const y = 0.3 + f * floorHeight
    b.part('round', x, y + floorHeight / 2, z, r * 2 - 0.4, floorHeight, r * 2 - 0.4, style.bay ? '#d8cfa9' : '#d9dcd8')
    b.part('round', x, y + floorHeight - 0.1, z, r * 2 + 0.2, 0.45, r * 2 + 0.2, style.wall)
  }
  b.part('round', x, h, z, r * 2 + 0.4, 0.4, r * 2 + 0.4, style.bay || style.band)
}

// Girls Hostel entrance from the university photograph: a curved cream canopy on
// two raking fins before a maroon wall, a green-glazed pointed arch and red steps.
function canopyEntrance(b, [x, z], lobby) {
  const maroon = styles.girls.bay, cream = '#f4ead0'
  wingWithPassages(b.at(x, z + .1), 12, .3, 0, 5.2, maroon, [{ x: 0, width: 4.2, head: 3.47 }])
  b.part('pointedOpening', x, 2.1, z + 0.3, 4.6, 4, 0.12, '#4f8d63')
  const foyer = b.at(x, z)
  openEntryGlazing(foyer.at(0, .23), 3.74, .52, 2.63)
  passageFloor(foyer, 4.2, -lobby.depth, .58, .52, '#ddd1be')
  foyer.box(0, 3.72, -2.4, .38, .08, 1.16, '#f9f0d9')
  for (let i = 0; i < 3; i++) b.part('round', x, 0.12 + i * 0.16, z + 1, 13 - i * 1.4, 0.16, 7.6 - i * 1.3, '#a9443a')
  b.part('round', x, 5.4, z + 0.5, 11.5, 0.55, 8.6, cream)
  b.box(x, 5.95, z + 4.1, 6.2, 0.7, 0.25, cream)
  b.box(x, 5.95, z + 4.25, 4.2, 0.36, 0.05, '#2f4b6a')
  for (const side of [-1, 1]) b.box(x + side * 4.3, 2.75, z + 2.8, 0.55, 5.9, 0.9, cream, 0, 0, side * 0.18)
}

/** Courtyard hostel with banded or bayed walls, optional round towers and a domed entrance tower. */
export function buildHostel(b, layout) {
  const { wings, towers = [], dome, stairs = [], entrance, entranceLobby, floors, solar = false } = layout
  const style = styles[layout.style] || styles.boys
  for (const [index, wing] of wings.entries())
    hostelWing(b, wing, wings, solar, style, index === 0 && entranceLobby ? { ...entranceLobby, x: entrance[0] - wing.x } : undefined)
  for (const [x, z] of towers) roundTower(b, x, z, floors)
  for (const [x, z] of stairs) stairDrum(b, x, z, floors, style)
  if (dome) {
    const host = wings.find(w => Math.abs(dome.x - w.x) < w.w / 2 && Math.abs(dome.z - w.z) < w.d / 2)
    ribbedDome(b, dome, domeTower(b, dome, host, host ? host.floors : floors))
  }
  if (entranceLobby) canopyEntrance(b, entrance, entranceLobby)
  else if (entrance) entrancePortico(b, entrance, floors)
  if (layout.street) innerStreet(b, layout.street, stairs)
}

/** Small parked car pointing along local z. */
function parkedCar(b, x, z, color, flip = 1) {
  b.box(x, 0.55, z, 1.72, 0.62, 4.0, color)
  b.box(x, 1.12, z - flip * 0.25, 1.5, 0.52, 2.1, color)
  b.box(x, 1.14, z - flip * 0.25, 1.52, 0.36, 1.9, '#3a4750')
  for (const sx of [-0.8, 0.8]) for (const sz of [-1.3, 1.3])
    b.cylinder(x + sx, 0.32, z + sz, 0.62, 0.22, 0.62, '#23272a', 0, 0, Math.PI / 2)
}

// The graduation reel (Instagram, @integralitesx) shows the street between two
// wings: red pavers where cars park beside one wing, grey pavers down the other
// side and a raised kerb with terracotta pots along the far wall.
function innerStreet(b, { x0, x1, z0, z1, kerb }, stairs) {
  const len = z1 - z0, cz = (z0 + z1) / 2
  const kx = x1 - kerb, split = x0 + (kx - x0) * 0.6
  b.box((x0 + split) / 2, 0.17, cz, split - x0, 0.06, len, '#b5604c')
  b.box((split + kx) / 2, 0.17, cz, kx - split, 0.06, len, '#a9a7a0')
  for (let z = z0 + 0.6; z < z1; z += 1.2) {
    b.box((x0 + split) / 2, 0.205, z, split - x0, 0.012, 0.05, '#9b4e3e')
    b.box((split + kx) / 2, 0.205, z, kx - split, 0.012, 0.05, '#8f8d86')
  }
  b.box(split, 0.205, cz, 0.12, 0.014, len, '#d6d2c6')
  const clear = z => !stairs.some(([sx, sz]) => sx > x0 && sx < x1 + 6 && Math.abs(z - sz) < 4.6)
  b.box(x1 - kerb / 2, 0.24, cz, kerb, 0.2, len, '#b9b6ad')
  b.box(kx + 0.06, 0.25, cz, 0.12, 0.22, len, '#d9d5ca')
  for (let z = z0 + 2; z < z1 - 1; z += 2.8) {
    if (!clear(z)) continue
    b.cylinder(x1 - kerb / 2, 0.62, z, 0.62, 0.56, 0.62, '#b0563a')
    b.part('crown', x1 - kerb / 2, 1.2, z, 0.95, 0.9, 0.95, z % 5.6 < 2.8 ? '#5c8a4c' : '#6a9655')
  }
  const colors = ['#c9c8c2', '#b7aa8e', '#e7e6e1', '#8d9296', '#c9c8c2', '#a59a85']
  for (const [i, z] of [-42, -36.5, -24, -18.5, -6, 4, 9.5].entries())
    parkedCar(b, x0 + 1.4, z, colors[i % colors.length], i % 3 ? 1 : -1)
}

/** Membrane barrel roof on a low colonnade, with ribs at regular bays. */
export function buildBarrelHall(b, layout) {
  const [w, d, h] = layout.size
  const { ribs, eaves, entryZ, entryWidth } = layout
  b.box(0, 0.15, 0, w + 1, 0.3, d + 1, '#c3beb2')
  for (const side of [-1, 1]) {
    const parapet = side > 0
      ? [[-d / 2, entryZ - entryWidth / 2], [entryZ + entryWidth / 2, d / 2]]
      : [[-d / 2, d / 2]]
    for (const [start, end] of parapet)
      b.box(side * w / 2, .75, (start + end) / 2, .3, 1.2, end - start, '#e6e3da')
    for (let i = 0; i <= ribs; i++) {
      const z = -d / 2 + i * d / ribs
      b.box(side * (w / 2 - 0.1), eaves / 2, z, 0.45, eaves, 0.45, '#d9dad5')
    }
  }
  b.box(0, eaves - 0.2, 0, w + 0.5, 0.4, d + 0.4, '#d9dad5')
  b.part('vault', 0, eaves, 0, w + 0.6, (h - eaves) * 2, d + 0.6, '#f2f2ee')
  for (let i = 0; i <= ribs; i++) {
    const z = -d / 2 + i * d / ribs
    b.part('vault', 0, eaves + 0.02, z, w + 0.85, (h - eaves) * 2 + 0.12, 0.28, '#c9cfcf')
  }
}
