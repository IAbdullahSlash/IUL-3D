import { roofSlab } from './block-details.js'

// White rendered walls with sky-blue bands and diamond tiles, as in the Commons
// photographs of the boys' and girls' hostels (Iumanager, CC BY 3.0).
const white = '#f3f2ec'
const shade = '#e3e3dc'
const blue = '#3d7fc1'
const tile = '#5c9ad3'
const glass = '#5e7883'
const domeBlue = '#3a78bf'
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

function hostelWing(b, wing, wings) {
  const { x, z, w, d, floors } = wing
  const top = floors * floorHeight + 0.3
  b.box(x, 0.15, z, w + 0.5, 0.3, d + 0.5, '#bdb8aa')
  b.box(x, top / 2 + 0.15, z, w, top, d, white)
  for (let f = 1; f <= floors; f++) b.box(x, 0.3 + f * floorHeight - 0.08, z, w + 0.22, 0.26, d + 0.22, blue)
  for (const face of faces(wing)) {
    const bays = Math.max(1, Math.round(face.span / 3.4))
    const pitch = face.span / bays
    const [ox, oz] = outward(face, 0.06)
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) * pitch - face.span / 2
      const [px, pz] = face.at(t)
      if (inside(wings, wing, px - ox * 8, pz - oz * 8)) continue
      for (let f = 0; f < floors; f++) {
        const y = 0.3 + f * floorHeight + 1.55
        b.box(px + ox, y, pz + oz, pitch * 0.5 + 0.3, 1.75, 0.1, shade, face.yaw)
        b.box(px + ox * 2, y, pz + oz * 2, pitch * 0.5, 1.5, 0.08, glass, face.yaw)
        b.box(px + ox * 3, y - 0.82, pz + oz * 3, pitch * 0.5 + 0.4, 0.1, 0.3, white, face.yaw)
      }
    }
    // Parapet with a running band of blue diamond tiles.
    const [mx, mz] = face.at(0)
    b.box(mx + ox, top + 0.7, mz + oz, face.span + 0.3, 1.1, 0.3, white, face.yaw)
    const tiles = Math.floor(face.span / 1.5)
    for (let i = 0; i < tiles; i++) {
      const [px, pz] = face.at((i + 0.5) * face.span / tiles - face.span / 2)
      if (inside(wings, wing, px - ox * 8, pz - oz * 8)) continue
      b.box(px + ox * 4, top + 0.7, pz + oz * 4, 0.42, 0.42, 0.06, tile, face.yaw, 0, Math.PI / 4)
    }
  }
  roofSlab(b.at(x, z), w - 0.3, d - 0.3, top + 0.15)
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
    b.part('pointedOpening', x + Math.sin(a) * (r + 0.32), base + drum * 0.5, z + Math.cos(a) * (r + 0.32), 1.9, 2.8, 0.25, blue, a)
  }
  b.part('round', x, base + drum + 0.2, z, r * 2 + 1.2, 0.4, r * 2 + 1.2, '#e8ecef')
  const spring = base + drum + 0.35
  b.part('dome', x, spring, z, r * 2, r * 1.3, r * 2, domeBlue)
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6 + Math.PI / 12
    b.part('dome', x + Math.sin(a) * r * 0.66, spring, z + Math.cos(a) * r * 0.66, r * 0.78, r * 1.02, r * 0.78, j % 2 ? '#4a8acb' : '#3f80c3', a)
  }
  b.part('round', x, spring + r * 1.3, z, 1.3, 0.5, 1.3, white)
  b.cylinder(x, spring + r * 1.3 + 1.1, z, 0.18, 2.1, 0.18, '#c9b46a')
  b.part('crown', x, spring + r * 1.3 + 2.25, z, 0.55, 0.55, 0.55, '#d8c27a')
}

function entrancePortico(b, [x, z], floors) {
  const h = Math.min(floors, 2) * floorHeight + 0.6
  b.box(x, 0.18, z + 2.4, 9, 0.36, 4.8, '#c8c2b3')
  for (const side of [-1, 1]) b.box(x + side * 3.8, h / 2, z + 4.2, 0.8, h, 0.8, white)
  b.part('pointedOpening', x, h / 2 + 0.3, z + 4.2, 7.2, h - 0.2, 0.9, white)
  b.box(x, h + 0.4, z + 2.8, 9.4, 0.5, 3.6, blue)
}

function stairDrum(b, x, z, floors) {
  const h = floors * floorHeight + 1.2, r = 4.2
  for (let f = 0; f < floors; f++) {
    const y = 0.3 + f * floorHeight
    b.part('round', x, y + floorHeight / 2, z, r * 2 - 0.4, floorHeight, r * 2 - 0.4, '#d9dcd8')
    b.part('round', x, y + floorHeight - 0.1, z, r * 2 + 0.2, 0.45, r * 2 + 0.2, white)
  }
  b.part('round', x, h, z, r * 2 + 0.4, 0.4, r * 2 + 0.4, blue)
}

/** Courtyard hostel with blue bands, optional round towers and a ribbed central dome. */
export function buildHostel(b, layout) {
  const { wings, towers = [], dome, stairs = [], entrance, floors } = layout
  for (const wing of wings) hostelWing(b, wing, wings)
  for (const [x, z] of towers) roundTower(b, x, z, floors)
  for (const [x, z] of stairs) stairDrum(b, x, z, floors)
  if (dome) {
    const host = wings.find(w => Math.abs(dome.x - w.x) < w.w / 2 && Math.abs(dome.z - w.z) < w.d / 2)
    const base = (host ? host.floors : floors) * floorHeight + 0.6
    b.part('round', dome.x, base / 2, dome.z, dome.r * 2 + 1.5, base, dome.r * 2 + 1.5, white)
    ribbedDome(b, dome, base)
  }
  if (entrance) entrancePortico(b, entrance, floors)
}

/** Membrane barrel roof on a low colonnade, with ribs at regular bays. */
export function buildBarrelHall(b, layout) {
  const [w, d, h] = layout.size
  const { ribs, eaves } = layout
  b.box(0, 0.15, 0, w + 1, 0.3, d + 1, '#c3beb2')
  for (const side of [-1, 1]) {
    b.box(side * w / 2, 0.75, 0, 0.3, 1.2, d, '#e6e3da')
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
