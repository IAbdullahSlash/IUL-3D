import { entranceSteps, openEntryGlazing, passageFloor, roofSlab, waterTank, wingWithPassages } from './block-details.js'

// The Administration Block follows Overture footprint 1fcf6b71 (18.7 m estimated
// height) beside the Campus Lawn. A campus member identified it, including the
// masjid inside. The elevations follow the Commons photograph "Admin Block
// Integral University" (Iumanager, CC BY 3.0): white walls with green floor trim,
// pointed arched windows, stepped bays, and a curved two-storey glazed entrance
// under a canopy facing the lawn, with a pavilion on the roof. Building-local
// metres: +x faces the lawn and z runs along the long frontage.
//
// The 2026 reels (Instagram, @integralunilko_official and @integralitesx) and
// the 2016 admissions film show the current look: an all-white symmetrical
// front with round-headed windows, a central bay that rises to an attic storey,
// and a wide curved canopy over a two-storey white screen and stage facing the
// lawn, used as the convocation backdrop. The 2011 green trim is now muted.
export const adminLayout = {
  size: [20, 48, 18.7], floors: 4, floorHeight: 3.85,
  portico: { z: 0, r: 7 },
  centre: { w: 16, proud: 1.0 },
  canopy: { span: 16, depth: 4.2 },
  bays: [-20, 20],
  entrance: [16.9, 0],
  avenueEntry: { x: 0, width: 4.6, height: 3.32, recess: 1.65, vestibuleDepth: 6.2 },
  // Three-storey annex on the west face toward Block A (Scholarship Cell). Its
  // curved bay carries the INTEGRAL UNIVERSITY / ADMINISTRATIVE BLOCK fascia over
  // the court entrance (on-site photograph, December 2026; the annex roof shows in
  // Esri imagery between the two blocks). Size and curve radius are interpreted.
  annex: { x0: -21, x1: -10, z0: 3.5, z1: 15, bay: { x: -15.5, r: 5.2 }, floors: 3 },
}

const white = '#f5f4ee'
const shade = '#e6e5de'
const green = '#8aa898'
const lime = '#5f9a55'
const glass = '#4d6870'

function archedWindow(b, x, y, z, yaw, w = 1.3, h = 2.3) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const out = d => [x + s * d, z + c * d]
  let [px, pz] = out(0.02)
  b.box(px, y - 0.15, pz, w - 0.2, h - 0.35, 0.08, glass, yaw)
  ;[px, pz] = out(0.08)
  b.part('segmentOpening', px, y, pz, w + 0.2, h, 0.12, green, yaw)
  ;[px, pz] = out(0.18)
  b.box(px, y - h / 2 - 0.05, pz, w + 0.45, 0.1, 0.32, white, yaw)
}

export function buildAdminBlock(b, layout = adminLayout) {
  const [w, d] = layout.size
  const { floors, floorHeight: fh, portico, bays, avenueEntry } = layout
  const top = floors * fh + 0.3
  b.box(0, 0.15, 0, w + 0.9, 0.3, d + 0.9, '#c8c3b5')
  const { x: entryX, width: entryWidth, height: entryHeight, recess, vestibuleDepth } = avenueEntry
  const entry = b.at(entryX, -d / 2, Math.PI)
  const passageZ = -d / 2 + recess
  b.box(0, top / 2 + .15, (recess + vestibuleDepth) / 2, w, top, d - recess - vestibuleDepth, white)
  wingWithPassages(b.at(0, passageZ + vestibuleDepth / 2), w, vestibuleDepth, .30, top + .15, white,
    [{ x: entryX, width: entryWidth, head: 3.7 }])
  passageFloor(b.at(entryX, 0), entryWidth, passageZ, passageZ + vestibuleDepth, .35)
  for (const z of [passageZ + 1.8, passageZ + 4.5]) b.box(entryX, 3.63, z, .29, .07, 1.2, '#faf1d5')
  b.box(0, (top + entryHeight) / 2 + 0.15, (recess - d) / 2, w, top - entryHeight, recess, white)
  for (const side of [-1, 1]) {
    const span = (w - entryWidth) / 2 + side * entryX
    entry.box(side * (entryWidth + span) / 2, entryHeight / 2 + 0.15, -recess / 2,
      span, entryHeight, recess, white)
  }
  openEntryGlazing(entry.at(0, -recess), entryWidth - 0.28, 0.3, 2.88)
  entry.box(0, 0.15, 0.58, entryWidth + 1.3, 0.3, 1.45, '#c8c3b5')
  entry.box(0, entryHeight + 0.2, 0.52, entryWidth + 1.38, 0.28, 1.45, white)
  entry.box(0, entryHeight + 0.2, 1.27, entryWidth + 1.38, 0.12, 0.1, green)
  for (let f = 1; f <= floors; f++) b.box(0, 0.3 + f * fh - 0.1, 0, w + 0.2, 0.2, d + 0.2, '#dcded8')

  // Long elevations: paired arched windows between shallow piers.
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2
    const count = Math.round(d / 3.2)
    for (let i = 0; i < count; i++) {
      const z = -d / 2 + (i + 0.5) * d / count
      if (side > 0 && Math.abs(z - portico.z) < layout.centre.w / 2 + 0.2) continue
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
      for (let f = 0; f < floors; f++) {
        if (end < 0 && f === 0 && Math.abs(x - entryX) < entryWidth / 2 + 0.9) continue
        archedWindow(b, x, 0.3 + f * fh + 1.85, end * d / 2, yaw)
      }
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

  // Central bay: projects from the lawn front and rises to an attic storey.
  const { centre, canopy } = layout
  const cx = w / 2 + centre.proud / 2, face = w / 2 + centre.proud
  b.box(cx, top / 2 + 0.15, 0, centre.proud + 0.02, top, centre.w, white)
  for (const side of [-1, 1]) {
    b.box(face + 0.1, top / 2 + 0.15, side * (centre.w / 2 - 0.4), 0.3, top, 0.8, shade)
    for (let f = 2; f < floors; f++) archedWindow(b, face, 0.3 + f * fh + 1.85, side * 4.6, Math.PI / 2, 1.6, 2.5)
  }
  for (let f = 2; f < floors; f++) for (const z of [-1.6, 1.6]) archedWindow(b, face, 0.3 + f * fh + 1.85, z, Math.PI / 2, 1.5, 2.5)
  const attic = b.at(w / 2 - 2.5, 0)
  attic.box(0, top + 1.8, 0, 7, 3.3, centre.w - 2, white)
  for (let i = 0; i < 5; i++) archedWindow(attic, 3.5, top + 1.75, (i - 2) * 2.6, Math.PI / 2, 1.4, 2.1)
  attic.box(0, top + 3.6, 0, 7.4, 0.3, centre.w - 1.6, shade)
  attic.box(2.6, top + 4.3, 0, 1.6, 1.1, 5.2, white)
  attic.part('round', 2.6, top + 4.95, 0, 1.6, 0.4, 5.2, white)
  for (const side of [-1, 1]) {
    // Slender round-topped turrets flank the attic, as in the 2011 photograph.
    const t = b.at(face - 0.6, side * (centre.w / 2 - 0.6))
    t.cylinder(0, top + 2.4, 0, 1.0, 4.6, 1.0, white)
    t.part('dome', 0, top + 4.7, 0, 1.15, 0.9, 1.15, white)
    t.cylinder(0, top + 5.55, 0, 0.08, 0.6, 0.08, '#b9a35c')
  }

  // Wide curved canopy over a two-storey white screen and the stage.
  const lower = 2 * fh, cy = 0.3 + lower
  const screen = b.at(face, 0, Math.PI / 2)
  screen.box(0, 0.3 + lower / 2, 0.05, canopy.span - 2.4, lower - 0.3, 0.12, '#eceee8')
  for (let i = 0; i <= 22; i++) screen.box((i / 22 - 0.5) * (canopy.span - 2.6), 0.3 + lower / 2, 0.14, 0.09, lower - 0.4, 0.08, '#d4d7d1')
  for (let j = 1; j < 6; j++) screen.box(0, 0.3 + j * lower / 6, 0.16, canopy.span - 2.6, 0.06, 0.06, '#d4d7d1')
  screen.box(0, 0.75, 0.2, canopy.span - 2.4, 0.9, 0.1, lime)
  const R = (canopy.span * canopy.span / 4 + canopy.depth * canopy.depth) / (2 * canopy.depth)
  const segs = 20
  for (let i = 0; i < segs; i++) {
    const z0 = -canopy.span / 2 + i * canopy.span / segs, z1 = z0 + canopy.span / segs, zm = (z0 + z1) / 2
    const reach = Math.sqrt(Math.max(0, R * R - zm * zm)) - (R - canopy.depth)
    b.box(face + reach / 2, cy + 0.2, zm, reach, 0.4, z1 - z0 + 0.02, white)
    const edge = Math.atan2(zm, Math.sqrt(Math.max(1, R * R - zm * zm)))
    b.box(face + reach, cy + 0.2, zm, 0.12, 0.44, (z1 - z0) / Math.cos(edge) + 0.04, green, -edge)
  }
  for (const side of [-1, 1]) b.cylinder(face + canopy.depth * 0.75, cy / 2, side * canopy.span * 0.36, 0.5, cy, 0.5, white)
  // Raised stage with steps down to the lawn.
  const stage = b.at(face + 2, 0)
  stage.box(0, 0.45, 0, 4, 0.9, canopy.span - 1.6, '#cfc9bb')
  stage.box(2.0, 0.85, 0, 0.12, 0.1, canopy.span - 1.6, lime)
  entranceSteps(b.at(face + 4, 0, Math.PI / 2), 9, 0.9, 3)
  // Red-brick apron along the front with potted plants.
  b.box(w / 2 + 3.2, 0.08, 0, 4.6, 0.12, d + 2, '#a8604e')
  for (let i = 0; i < 16; i++) {
    const z = -d / 2 + 1.5 + i * (d - 3) / 15
    if (Math.abs(z) < canopy.span / 2 + 0.5) continue
    b.cylinder(w / 2 + 1.4, 0.38, z, 0.6, 0.6, 0.6, '#b4704f')
    b.part('crown', w / 2 + 1.4, 1.0, z, 0.9, 0.9, 0.9, '#5d8a4e')
  }

  // Parapet, roof and the pavilion above the entrance.
  for (const side of [-1, 1]) {
    b.box(side * w / 2, top + 0.6, 0, 0.3, 0.9, d + 0.3, white)
    b.box(0, top + 0.6, side * d / 2, w + 0.3, 0.9, 0.3, white)
    b.box(side * w / 2, top + 1.08, 0, 0.42, 0.08, d + 0.42, green)
    b.box(0, top + 1.08, side * d / 2, w + 0.42, 0.08, 0.42, green)
  }
  roofSlab(b, w - 0.4, d - 0.4, top + 0.15)
  courtAnnex(b, layout)
  b.box(-w / 4, top + 1.45, d / 4, 4, 2.6, 4.6, shade)
  waterTank(b.at(-w / 4, -d / 4), top + 0.15, 1.5)
  waterTank(b.at(-w / 4 + 2, -d / 4), top + 0.15, 1.5)
}

// The court annex: a plain block against the west wall with a curved bay toward
// the court. The bay's ground floor is set back as a glazed lobby under the
// first-floor balcony; the fascia above the lobby carries the block's name.
function courtAnnex(b, { annex, floorHeight: fh }) {
  const { x0, x1, z0, z1, bay, floors } = annex
  const top = 0.3 + floors * fh
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  b.box(cx, top / 2 + 0.15, cz, x1 - x0, top, z1 - z0, white)
  for (let f = 1; f <= floors; f++) b.box(cx, 0.3 + f * fh - 0.1, cz, x1 - x0 + 0.2, 0.2, z1 - z0 + 0.2, '#dcded8')
  // Arched windows on the outer (-x) and court-end (+z) faces.
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < 3; i++) archedWindow(b, x0, 0.3 + f * fh + 1.85, z0 + 2.4 + i * 3.6, -Math.PI / 2)
    for (let i = 0; i < 2; i++) archedWindow(b, x0 + 2.4 + i * 3.4, 0.3 + f * fh + 1.85, z1, 0)
  }
  // Curved bay: recessed glazed lobby, then two full storeys with a balcony rail.
  const { x: bx, r } = bay
  b.box(bx, 0.15, z0, r * 2 + 1, 0.3, 1.2, '#c8c3b5')
  b.part('round', bx, 0.3 + fh / 2, z0, (r - 1.2) * 2, fh - 0.3, (r - 1.2) * 2, glass)
  for (let f = 1; f < floors; f++) {
    const y = 0.3 + f * fh
    b.part('round', bx, y + fh / 2 - 0.1, z0, r * 2, fh - 0.2, r * 2, white)
    b.part('round', bx, y + fh * 0.52, z0, r * 2 + 0.06, 1.25, r * 2 + 0.06, glass)
    b.part('round', bx, y - 0.1, z0, r * 2 + 0.5, 0.22, r * 2 + 0.5, green)
    b.part('round', bx, y + 0.55, z0, r * 2 + 0.36, 0.08, r * 2 + 0.36, '#c9cdc7')
  }
  b.part('round', bx, top + 0.25, z0, r * 2 + 0.3, 0.5, r * 2 + 0.3, white)
  b.part('round', bx, top + 0.52, z0, r * 2 + 0.4, 0.08, r * 2 + 0.4, green)
  // Fascia over the lobby door (lettering in campus-signs.js) with green lines.
  b.box(bx, 0.3 + fh - 0.45, z0 - r - 0.05, 6.6, 1.3, 0.24, '#f4f3ee')
  for (const y of [0.3 + fh - 1.08, 0.3 + fh + 0.18]) b.box(bx, y, z0 - r - 0.18, 6.7, 0.07, 0.06, lime)
  // Steps up to the lobby and a ramp with a steel rail along the main wall.
  for (let s = 0; s < 2; s++) b.box(bx, 0.1 + s * 0.1, z0 - r + 0.6 - s * 0.45, 3.4 - s * 0.4, 0.2 + s * 0.2, 0.9, '#c8c3b5')
  b.box(-10.9, 0.18, z0 - 6.5, 1.4, 0.18, 7, '#c8c3b5', 0, 0.03)
  for (let i = 0; i <= 5; i++) b.box(-11.6, 0.65, z0 - 9.8 + i * 1.3, 0.05, 0.9, 0.05, '#b9bec0')
  b.box(-11.6, 1.08, z0 - 6.5, 0.06, 0.06, 6.6, '#b9bec0')
}
