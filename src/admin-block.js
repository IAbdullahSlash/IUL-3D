import { entranceSteps, roofSlab, waterTank } from './block-details.js'

// The Administration Block follows Overture footprint 1fcf6b71 (18.7 m estimated
// height) beside the Campus Lawn. A campus member identified it, including the
// masjid inside. The elevations follow the Commons photograph "Admin Block
// Integral University" (Iumanager, CC BY 3.0): white walls with green floor trim,
// pointed arched windows, stepped bays, and a curved two-storey glazed entrance
// under a canopy facing the lawn, with a pavilion on the roof. Building-local
// metres: +x faces the lawn and z runs along the long frontage.
export const adminLayout = {
  size: [20, 48, 18.7], floors: 4, floorHeight: 3.85,
  portico: { z: 0, r: 6.4 },
  bays: [-20, 20],
  entrance: [16.9, 0],
}

const white = '#f5f4ee'
const shade = '#e6e5de'
const green = '#4f8b3b'
const lime = '#6fb24a'
const glass = '#4d6870'

function archedWindow(b, x, y, z, yaw, w = 1.3, h = 2.3) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const out = d => [x + s * d, z + c * d]
  let [px, pz] = out(0.02)
  b.box(px, y - 0.15, pz, w - 0.2, h - 0.35, 0.08, glass, yaw)
  ;[px, pz] = out(0.08)
  b.part('pointedOpening', px, y, pz, w + 0.2, h, 0.12, green, yaw)
  ;[px, pz] = out(0.18)
  b.box(px, y - h / 2 - 0.05, pz, w + 0.45, 0.1, 0.32, white, yaw)
}

export function buildAdminBlock(b, layout = adminLayout) {
  const [w, d] = layout.size
  const { floors, floorHeight: fh, portico, bays } = layout
  const top = floors * fh + 0.3
  b.box(0, 0.15, 0, w + 0.9, 0.3, d + 0.9, '#c8c3b5')
  b.box(0, top / 2 + 0.15, 0, w, top, d, white)
  for (let f = 1; f <= floors; f++) b.box(0, 0.3 + f * fh - 0.1, 0, w + 0.2, 0.2, d + 0.2, green)

  // Long elevations: paired arched windows between shallow piers.
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2
    const count = Math.round(d / 3.2)
    for (let i = 0; i < count; i++) {
      const z = -d / 2 + (i + 0.5) * d / count
      if (side > 0 && Math.abs(z - portico.z) < portico.r + 0.4) continue
      for (let f = 0; f < floors; f++) {
        const y = 0.3 + f * fh + 1.85
        archedWindow(b, side * w / 2, y, z, yaw)
        if (side > 0 && (i + f) % 3 === 0) b.box(side * (w / 2 + 0.35), y - 1.45, z + 0.5, 0.6, 0.45, 0.8, '#dad9d1')
      }
      if (i % 2 === 0) b.box(side * (w / 2 + 0.14), top / 2 + 0.15, z - d / count / 2, 0.28, top, 0.42, shade)
    }
  }
  // End elevations.
  for (const end of [-1, 1]) {
    const yaw = end > 0 ? 0 : Math.PI
    const count = Math.round(w / 3.3)
    for (let i = 0; i < count; i++) {
      const x = -w / 2 + (i + 0.5) * w / count
      for (let f = 0; f < floors; f++) archedWindow(b, x, 0.3 + f * fh + 1.85, end * d / 2, yaw)
    }
  }
  // Stepped bays at either end of the lawn front, each rising to a curved parapet.
  for (const z of bays) {
    b.box(w / 2 + 1.1, top / 2 + 0.15, z, 2.2, top, 6.4, white)
    for (let f = 1; f <= floors; f++) b.box(w / 2 + 1.1, 0.3 + f * fh - 0.1, z, 2.4, 0.2, 6.6, green)
    for (let f = 0; f < floors; f++) archedWindow(b, w / 2 + 2.2, 0.3 + f * fh + 1.85, z, Math.PI / 2, 1.5, 2.4)
    b.part('round', w / 2 + 1.1, top + 0.75, z, 2.4, 1.5, 6.6, white)
    b.box(w / 2 + 1.1, top + 1.55, z, 2.5, 0.12, 6.7, green)
  }

  // Curved two-storey glazed entrance under a canopy, with a balcony above.
  const { r, z: pz } = portico
  const lower = 2 * fh
  b.part('round', w / 2, 0.55, pz, r * 2 + 0.2, 0.5, r * 2 + 0.2, lime)
  b.part('round', w / 2, 0.3 + lower / 2, pz, r * 2 - 0.3, lower - 0.4, r * 2 - 0.3, glass)
  for (let j = 0; j <= 10; j++) {
    const a = -Math.PI / 2 + j * Math.PI / 10
    const x = w / 2 + Math.cos(a) * (r - 0.1), z = pz + Math.sin(a) * (r - 0.1)
    b.box(x, 0.3 + lower / 2, z, 0.12, lower - 0.4, 0.12, '#dfe3df')
  }
  b.part('round', w / 2, 0.3 + fh, pz, r * 2 - 0.1, 0.18, r * 2 - 0.1, '#dfe3df')
  b.part('round', w / 2, 0.3 + lower + 0.18, pz, r * 2 + 1.6, 0.36, r * 2 + 1.6, white)
  b.part('round', w / 2, 0.3 + lower + 0.42, pz, r * 2 + 1.7, 0.14, r * 2 + 1.7, green)
  b.part('round', w / 2, 0.3 + lower + 0.95, pz, r * 2 + 0.9, 1.05, r * 2 + 0.9, white)
  b.part('round', w / 2, 0.3 + lower + 1.5, pz, r * 2 + 1.0, 0.08, r * 2 + 1.0, green)
  for (const side of [-1, 1]) b.cylinder(w / 2 + r * 0.66, 0.3 + lower / 2, pz + side * r * 0.72, 0.55, lower, 0.55, white)
  entranceSteps(b.at(w / 2 + r + 0.15, pz, Math.PI / 2), 7.6, 0.45, 3)

  // Parapet, roof and the pavilion above the entrance.
  for (const side of [-1, 1]) {
    b.box(side * w / 2, top + 0.6, 0, 0.3, 0.9, d + 0.3, white)
    b.box(0, top + 0.6, side * d / 2, w + 0.3, 0.9, 0.3, white)
    b.box(side * w / 2, top + 1.08, 0, 0.42, 0.08, d + 0.42, green)
    b.box(0, top + 1.08, side * d / 2, w + 0.42, 0.08, 0.42, green)
  }
  roofSlab(b, w - 0.4, d - 0.4, top + 0.15)
  const pav = b.at(w / 2 - 3.2, pz)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pav.box(sx * 2.2, top + 1.6, sz * 2.8, 0.45, 2.9, 0.45, white)
  pav.box(0, top + 3.15, 0, 5.6, 0.32, 7, white)
  pav.part('round', 2.4, top + 3.15, 0, 2.6, 0.34, 7, white)
  pav.box(0, top + 3.36, 0, 5.8, 0.1, 7.2, green)
  b.box(-w / 4, top + 1.45, d / 4, 4, 2.6, 4.6, shade)
  waterTank(b.at(-w / 4, -d / 4), top + 0.15, 1.5)
  waterTank(b.at(-w / 4 + 2, -d / 4), top + 0.15, 1.5)
}
