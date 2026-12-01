import {
  hospitalAnnex, hospitalConnectors, hospitalEast, hospitalForecourt, hospitalGarden, hospitalLayout,
  hospitalPavilion, hospitalTower, hospitalWest,
  medicalLayout, outpatientLayout,
} from './clinical-layouts.js'
import { edges, entranceSteps, entryGlazing, openEntryGlazing, passageFloor, roofEdge, roofSlab, waterTank, windowBay, wingWithVestibule } from './block-details.js'

const redTrim = '#a25d5a'
const lightConcrete = '#e9e5db'
const darkMetal = '#51606b'
// Commons photographs of IIMS&R (Iumanager, CC BY 3.0) show speckled beige and grey
// granite cladding, deep maroon floor bands and a maroon coping on every clinical block.
const maroon = '#7a3a33'
const westColors = { wall: '#dccfb2', stripe: '#86453b', frame: '#c9c2ae', glass: '#56686b', coping: maroon }
const eastColors = { wall: '#d6c9ae', stripe: '#8a4a3f', frame: '#c4bea9', glass: '#536a70', coping: maroon }
const linkColors = { wall: '#e2d8c3', stripe: '#9b6a5c', frame: '#c6c2b2', glass: '#527077', coping: maroon }
const outpatientColors = { wall: '#cfccc2', stripe: '#7e8482', frame: '#bfc3bd', glass: '#4c6d72', coping: maroon }
const granite = { wall: '#c9c6bc', stripe: '#7d8381', frame: '#bcc0ba', glass: '#4f6a70', coping: maroon }

function floorTier(b, w, d, bottom, h, colors, pitch = 3.72, vestibule) {
  const { wall, stripe, frame, glass } = colors
  if (bottom === 0.24) b.box(0, 0.118, 0, w + 0.16, 0.236, d + 0.16, '#aeaa9f')
  if (vestibule) wingWithVestibule(b, w, d, bottom, bottom + h, wall, vestibule)
  else b.box(0, bottom + h / 2, 0, w, h, d, wall)
  for (const [edge, [facade, span]] of edges(b, w, d).entries()) {
    const entrance = edge === 0 ? vestibule : null
    const count = Math.max(2, Math.round((span - 1.1) / pitch))
    const bay = (span - 0.6) / count
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * bay
      if (!entrance || Math.abs(x - entrance.x) >= entrance.width / 2 + bay * .38)
        windowBay(facade, x, bottom + h * 0.54, bay * 0.73, h * 0.51, 3, glass, frame)
      const pier = x + bay / 2
      if (i < count - 1 && (!entrance || Math.abs(pier - entrance.x) >= entrance.width / 2 + .1))
        facade.box(pier, bottom + h / 2, 0.095, 0.18, h - 0.55, 0.27, wall)
    }
    facade.box(0, bottom + h - 0.32, 0.18, span + 0.8, 0.57, 0.48, stripe)
    facade.box(0, bottom + h + 0.025, 0.25, span + 0.84, 0.112, 0.4, '#ded5c7')
  }
}

function wardRoof(b, w, d, y, stripe, coping = '#d7cdbd') {
  roofSlab(b, w + 0.35, d + 0.35, y)
  for (const [wall, span] of edges(b, w, d)) roofEdge(wall, span, y, 0.65, stripe, coping)
}

function steppedWard(b, tiers, colors) {
  let bottom = 0.24
  for (const [i, tier] of tiers.entries()) {
    const { x, z, w, d, h } = tier
    const t = b.at(x, z)
    floorTier(t, w, d, bottom, h, colors)
    bottom += h
    if (i === tiers.length - 1) wardRoof(t, w, d, bottom, colors.stripe, colors.coping)
  }
}

function rectangularWard(b, zone, colors, pitch, vestibule) {
  const { x, z, w, d, h, levels } = zone
  const t = b.at(x, z)
  const floorHeight = (h - 0.24) / levels
  for (let i = 0; i < levels; i++)
    floorTier(t, w, d, 0.24 + i * floorHeight, floorHeight, colors, pitch, i === 0 ? vestibule : undefined)
  wardRoof(t, w, d, h, colors.stripe, colors.coping)
}

function glazedCorner(b) {
  const { x, z, w, d, h, levels } = hospitalTower
  const tower = b.at(x, z)
  tower.box(0, 0.118, 0, w + 0.16, 0.236, d + 0.16, '#b8b4a7')
  tower.box(0, (h + 0.24) / 2, 0, w, h - 0.24, d, '#deded4')
  for (const [face, span] of edges(tower, w, d)) {
    const bays = Math.max(2, Math.round(span / 2.65))
    const bay = span / bays
    const rise = h / levels
    face.box(0, h / 2, 0.069, span - 0.20, h - 0.9, 0.13, '#55646f')
    for (let floor = 0; floor <= levels; floor++)
      face.box(0, floor * rise + 0.22, 0.26, span + 0.08, 0.32, 0.45, lightConcrete)
    for (let i = 0; i <= bays; i++)
      face.box((i / bays - 0.5) * (span - 0.15), h / 2, 0.23, 0.23, h + 0.3, 0.44, lightConcrete)
    for (let i = 0; i < bays; i++)
      face.box((i + 0.5 - bays / 2) * bay, h / 2, 0.17, 0.073, h - 0.8, 0.15, '#aec3c6')
  }
  wardRoof(tower, w, d, h, '#a7a19a')
  tower.box(-4.05, h + 0.99, 22.55, 5.4, 1.98, 5.3, '#c3bbb2')
  roofSlab(tower.at(-4.05, 22.55), 5.74, 5.62, h + 2.02)
}

function hospitalStairs(b) {
  const { x, z, w, d, levels, rise } = hospitalLayout.stairs
  const s = b.at(x, z)
  const run = w - 2.45
  s.box(0, 0.13, 0, w, 0.26, d, '#bcb4a6')
  s.box(0, levels * rise / 2, -d / 2 + 0.18, w - 0.07, levels * rise, 0.43, '#8d8e87')
  for (const side of [-1, 1])
    s.box(side * (w / 2 - 0.18), levels * rise / 2, 0, 0.35, levels * rise, d, lightConcrete)
  for (let i = 0; i < levels; i++) {
    const y = 0.25 + i * rise
    s.box(-w / 2 + 0.84, y - 0.08, 1.1, 1.67, 0.27, d - 1.65, lightConcrete)
    s.box(w / 2 - 0.84, y + rise / 2, 0.18, 1.67, 0.25, d - 0.31, lightConcrete)
    for (let j = 0; j < 12; j++) {
      const t = (j + 0.5) / 12, px = (t - 0.5) * run
      s.box(px, y + t * rise / 2, 1.76, run / 12 + 0.05, 0.22, 1.72, '#b6b2a9')
      if (i < levels - 1)
        s.box(px, y + (2 - t) * rise / 2, -0.24, run / 12 + 0.05, 0.22, 1.72, '#b6b2a9')
    }
    const roll = Math.atan2(rise / 2, run)
    s.box(0, y + rise / 4 + 0.85, 2.71, Math.hypot(run, rise / 2) + 0.33,
      0.17, 0.19, redTrim, 0, 0, roll)
    s.box(0, y + rise / 4 + 0.32, 2.70, Math.hypot(run, rise / 2) + 0.24,
      0.09, 0.09, '#c8bcb0', 0, 0, roll)
    for (let j = 0; j <= 4; j++) {
      const frac = j / 4
      s.box((frac - 0.5) * run, y + frac * rise / 2 + 0.49, 2.71, 0.072, 1.02, 0.11, '#b0aaa0')
    }
    s.box(w / 2 - 0.83, y + rise / 2 + 0.87, 3.02, 1.65, 0.18, 0.17, redTrim)
  }
  roofSlab(s.at(0, -0.58), w + 0.24, d - 0.98, levels * rise + 0.6)
}

function coveredEntrance(b, width, projection, y, stripe, sill, glaze = true) {
  if (glaze) entryGlazing(b.at(0, -0.11), width * 0.52, sill, y - sill - 0.24)
  b.box(0, sill / 2, projection / 2, width + 0.22, sill, projection + 0.18, '#b5aea4')
  b.box(0, y + 0.21, projection / 2, width + 0.35, 0.45, projection + 0.4, lightConcrete)
  b.box(0, y + 0.35, projection + 0.22, width + 0.38, 0.27, 0.13, stripe)
  for (const side of [-1, 1]) {
    b.box(side * (width / 2 - 0.65), y / 2, projection - 0.32, 0.47, y, 0.52, '#c8beb2')
  }
}

export function buildHospital(b) {
  const { entrance, porch, sign, emergency } = hospitalLayout
  steppedWard(b, hospitalWest, westColors)
  steppedWard(b, hospitalEast, eastColors)
  // The reel aerials show a low annex with an octagonal pavilion where the
  // mapped western link stands. It faces a red-brick forecourt and a circular garden.
  const [, ...links] = hospitalConnectors
  westAnnex(b)
  forecourt(b)
  for (const [i, link] of links.entries())
    rectangularWard(b, link, linkColors, 3.72, i === 0 ? { ...porch.vestibule, x: porch.x - link.x } : undefined)
  glazedCorner(b)
  hospitalStairs(b)

  const lobby = b.at(porch.x, porch.z)
  coveredEntrance(lobby, porch.w, 2.6, 3.64, redTrim, 0.28, false)
  openEntryGlazing(lobby.at(0, -.09), 7.8, .34, 2.91)
  passageFloor(lobby, porch.vestibule.width, -porch.vestibule.depth - .24, 2.2, .34)
  for (const x of [-2.9, 2.9]) lobby.box(x, 3.6, -3.2, .38, .08, 1.52, '#fff3d3')
  waitingBench(lobby, 3.42, -3.42, Math.PI / 2, 4)
  b.box(entrance[0], 0.116, entrance[1], 18.4, 0.2, 5.69, '#bcae9d')
  entranceSteps(b.at(porch.x, porch.z + 2.15), 13.8, 0.34, 2)
  ogeePortal(b.at(porch.x, porch.z + 1.6), 9.6, 11.4)
  for (const dx of [-12.4, -7.6, 7.6, 12.4]) lozengePanel(b.at(porch.x + dx, porch.z - 0.12), 5.6)
  const clinic = b.at((emergency.x + emergency.bloodBankX) / 2, emergency.wallZ)
  clinic.box(0, 2.17, 0, 24.5, 4.1, 0.45, '#d8caba')
  coveredEntrance(clinic, 24.55, 1.32, 4.53, redTrim, 0.26, false)
  clinic.box(0, 0.11, 3.6, 26, 0.19, 7.12, '#b9a999')
  for (const x of [-4.825, 4.825]) {
    entryGlazing(clinic.at(x, 0.26), 6.41, 0.3, 3.3)
  }
  // The blue roof lettering is mounted on a narrow steel frame.
  for (let i = 0; i < 7; i++)
    b.box(sign.x + (i / 6 - 0.5) * sign.w, sign.y - 0.86, sign.z,
      0.075, 3.03, 0.075, '#7d8886')
  for (const y of [sign.y - 0.86, sign.y + 0.19])
    b.box(sign.x, y, sign.z, sign.w, 0.068, 0.08, '#899392')
  b.box(-34.3, 22.73, -14.8, 8.31, 1.87, 7.2, '#d7c7b5')
  roofSlab(b.at(-34.3, -14.8), 8.59, 7.45, 23.68)
}

function rooftopVent(b, y, w = 3.4, d = 1.98) {
  b.box(0, y + 0.21, 0, w + 0.18, 0.42, d + 0.18, '#b9b7ae')
  b.box(0, y + 0.75, 0, w, 0.72, d, '#9daba8')
  for (const side of [-1, 1]) {
    b.cylinder(side * w * 0.25, y + 1.15, 0, d * 0.66, 0.12, d * 0.66, darkMetal)
    for (let i = -2; i <= 2; i++)
      b.box(side * w * 0.25 + i * d * 0.1, y + 1.217, 0, 0.043, 0.02, d * 0.52, '#aab6b0')
  }
}

function plantRoom(b, room, roofY, stripe) {
  const { x, z, w, d, h } = room
  const root = b.at(x, z)
  root.box(0, (h + roofY) / 2, 0, w, h - roofY, d, lightConcrete)
  for (const [face, width] of edges(root, w, d)) {
    face.box(0, (h + roofY) / 2, 0.08, width * 0.66, (h - roofY) * 0.57, 0.14, '#5f6f71')
    for (let i = -3; i <= 3; i++)
      face.box(i * width * 0.095, (h + roofY) / 2, 0.16, 0.069, (h - roofY) * 0.54, 0.069, '#a7b5b3')
  }
  wardRoof(root, w, d, h, stripe)
}

// Campus reels show Block J (its door carries a J board) as a white slab of
// about ten storeys: sage piers and floor bands frame a grid of round-headed
// windows, a full-height maroon pointed arch is recessed into the long front
// and the end, and small merlons line the parapet. It is the only mapped
// Phase 1 block of that height, so the model applies it to this footprint.
const blockJ = { wall: '#f2f1eb', sage: '#9fb3a7', glass: '#4a6772', surround: '#e2e5de', arch: '#7c4057' }

function blockJFacade(face, span, bottom, top, levels, archAt = null, entrance) {
  const { wall, sage, glass, surround, arch } = blockJ
  const floor = (top - bottom) / levels
  const count = Math.max(2, Math.round(span / 3.6)), bay = span / count
  const archW = 6.4
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * bay
    if (archAt !== null && Math.abs(x - archAt) < archW / 2 + 0.4) continue
    for (let f = 0; f < levels; f++) {
      if (!f && entrance && Math.abs(x - entrance.x) < entrance.width / 2 + bay * .31) continue
      const y = bottom + f * floor + floor * 0.5
      // The opening shape is a panel with an arched hole; glass sits behind it.
      face.box(x, y, 0.03, bay * 0.46, floor * 0.6, 0.04, glass)
      face.part('segmentOpening', x, y, 0.1, bay * 0.54, floor * 0.64, 0.08, surround)
      face.box(x, y - floor * 0.33, 0.17, bay * 0.58, 0.08, 0.22, wall)
    }
  }
  const gap = archAt === null ? null : [archAt - archW / 1.6, archAt + archW / 1.6]
  for (let i = 0; i <= count; i++) {
    const x = (i - count / 2) * bay
    const base = entrance && Math.abs(x - entrance.x) < entrance.width / 2 + .14 ? bottom + floor : bottom
    if (!gap || x < gap[0] || x > gap[1]) face.box(x, (base + top) / 2, 0.16, 0.26, top - base, 0.3, sage)
  }
  // Floor bands stop either side of the arch.
  const runs = gap ? [[-span / 2 - 0.25, gap[0]], [gap[1], span / 2 + 0.25]] : [[-span / 2 - 0.25, span / 2 + 0.25]]
  for (let f = 1; f <= levels; f++) for (const [a, c] of runs)
    face.box((a + c) / 2, bottom + f * floor - 0.1, 0.2, c - a, 0.13, 0.36, sage)
  if (archAt !== null) {
    const h = top - bottom - floor * 0.6
    face.box(archAt, bottom + h / 2, 0.02, archW, h, 0.04, arch)
    for (let f = 1; f < levels; f++) face.box(archAt, bottom + f * floor, 0.06, archW, 0.06, 0.06, '#a7b4b0')
    face.part('pointedOpening', archAt, bottom + h / 2, 0.12, archW / 0.8, h, 0.16, wall)
    // New reels show a sunburst fanlight in the arch head, a column of diamond
    // tiles beside the arch and a flat canopy on posts over the doors.
    const head = bottom + h * 0.86
    face.part('round', archAt, head, 0.07, archW * 0.62, 0.04, archW * 0.62, '#e8e4dc', 0, Math.PI / 2)
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i + 0.5) * Math.PI / 7
      face.box(archAt + Math.sin(ang) * archW * 0.16, head + Math.cos(ang) * archW * 0.16, 0.1, 0.08, archW * 0.3, 0.04, '#a7b4b0', 0, 0, -ang)
    }
    for (const side of [-1, 1])
      for (let f = 1; f < levels; f++)
        face.box(archAt + side * (archW / 1.6 + 0.55), bottom + f * floor + floor * 0.45, 0.2, 0.42, 0.42, 0.04, sage, 0, 0, Math.PI / 4)
    const cy = 3.3, cd = 4.2
    face.box(archAt, cy, cd / 2, archW + 1.2, 0.18, cd, '#d9dcd6')
    face.box(archAt, cy + 0.12, cd, archW + 1.3, 0.12, 0.08, sage)
    for (const side of [-1, 1]) face.cylinder(archAt + side * (archW / 2 + 0.3), cy / 2, cd - 0.3, 0.14, cy, 0.14, '#9aa29f')
  }
  // Small merlons stand along the parapet.
  const merlons = Math.round(span / 1.9)
  face.box(0, top + 0.35, 0.05, span + 0.3, 0.7, 0.3, wall)
  face.box(0, top + 0.72, 0.12, span + 0.34, 0.08, 0.34, sage)
  for (let i = 0; i <= merlons; i++) face.box((i / merlons - 0.5) * span, top + 1.08, 0.05, 0.5, 0.65, 0.3, wall)
}

function blockJWard(b, zone, arches = {}, vestibule) {
  const { x, z, w, d, h, levels } = zone
  const t = b.at(x, z)
  t.box(0, 0.118, 0, w + 0.16, 0.236, d + 0.16, '#aeaa9f')
  if (vestibule) wingWithVestibule(t, w, d, .24, h, blockJ.wall, vestibule)
  else t.box(0, (h + 0.24) / 2, 0, w, h - 0.24, d, blockJ.wall)
  edges(t, w, d).forEach(([face, span], i) => blockJFacade(face, span, 0.24, h, levels, arches[i] ?? null, i === 0 ? vestibule : undefined))
  roofSlab(t, w + 0.1, d + 0.1, h)
}

/** "J" board beside a door, white strokes on dark teal. */
function letterBoard(b, y) {
  b.box(0, y, 0.05, 0.9, 1.0, 0.08, '#24484f')
  b.box(0.12, y + 0.06, 0.1, 0.14, 0.62, 0.03, '#f4f4ef')
  b.box(-0.02, y - 0.25, 0.1, 0.42, 0.13, 0.03, '#f4f4ef')
  b.box(-0.17, y - 0.15, 0.1, 0.12, 0.25, 0.03, '#f4f4ef')
}

export function buildMedical(b) {
  const { main, wing, core, entrance, vestibule } = medicalLayout
  // The long north front and the east end carry the recessed arch.
  blockJWard(b, { ...main, levels: 9 }, { 1: 0, 2: 0 })
  blockJWard(b, { ...wing, levels: 8 }, {}, { ...vestibule, x: entrance[0] - wing.x })
  plantRoom(b, core, main.h, blockJ.sage)
  for (const x of [-28.1, -17.4, -9.6]) rooftopVent(b.at(x, main.z - 0.14), main.h)
  waterTank(b.at(19.15, 9.5), wing.h)
  const door = b.at(entrance[0], wing.z + wing.d / 2)
  coveredEntrance(door, 7.3, 1.27, 3.55, blockJ.sage, 0.21, false)
  openEntryGlazing(door.at(0, -.08), 4.61, .25, 2.82)
  passageFloor(door, vestibule.width, -vestibule.depth, 1.27, .25)
  for (const z of [-1.46, -3.77]) door.box(0, 3.51, z, .3, .07, 1.24, '#fff5d7')
  letterBoard(door.at(5.2, 0.3), 2.4)
}

// A floor tier with perimeter walls instead of a solid mass, so an interior can
// show through. gaps[i] = [x0, x1, height?] opens edge i (edges() order).
function shellTier(b, w, d, bottom, h, colors, pitch = 3.72, gaps = {}) {
  const { wall, stripe, frame, glass } = colors
  const t = 0.45
  if (bottom === 0.24) b.box(0, 0.118, 0, w + 0.16, 0.236, d + 0.16, '#aeaa9f')
  for (const [i, [facade, span]] of edges(b, w, d).entries()) {
    const gap = gaps[i]
    const inGap = x => gap && x > gap[0] - 0.4 && x < gap[1] + 0.4
    const runs = gap ? [[-span / 2, gap[0]], [gap[1], span / 2]] : [[-span / 2, span / 2]]
    for (const [a, c] of runs) if (c - a > 0.05) facade.box((a + c) / 2, bottom + h / 2, -t / 2, c - a, h, t, wall)
    if (gap?.[2]) facade.box((gap[0] + gap[1]) / 2, bottom + gap[2] + (h - gap[2]) / 2, -t / 2, gap[1] - gap[0], h - gap[2], t, wall)
    const count = Math.max(2, Math.round((span - 1.1) / pitch))
    const bay = (span - 0.6) / count
    for (let n = 0; n < count; n++) {
      const x = (n + 0.5 - count / 2) * bay
      if (!inGap(x)) windowBay(facade, x, bottom + h * 0.54, bay * 0.73, h * 0.51, 3, glass, frame)
      if (n < count - 1 && !inGap(x + bay / 2)) facade.box(x + bay / 2, bottom + h / 2, 0.095, 0.18, h - 0.55, 0.27, wall)
    }
    facade.box(0, bottom + h - 0.32, 0.18, span + 0.8, 0.57, 0.48, stripe)
    facade.box(0, bottom + h + 0.025, 0.25, span + 0.84, 0.112, 0.4, '#ded5c7')
  }
}

// OPD interior from the 2024 campus tour: a long lobby behind the entrance with
// glass-fronted consultation rooms, steel waiting benches and yellow signs, and
// a round atrium of white columns and grey ornamental gallery railings rising
// through every floor to the glass dome. Floors are cream tile with a tan runner;
// brown granite pillars carry a yellow band.
const opdInterior = { cream: '#eee9dc', runner: '#c79a64', partition: '#d4e0df', frost: '#eef3f2', granite: '#6b4a3d', steel: '#9aa3a6', rail: '#7d8689' }

function waitingBench(b, x, z, yaw, seats = 4) {
  const { steel } = opdInterior
  const c = Math.cos(yaw), s = Math.sin(yaw), len = seats * 0.6
  b.box(x, 0.68, z, len, 0.06, 0.48, '#c9cdcd', yaw)
  b.box(x - s * 0.24, 0.98, z - c * 0.24, len, 0.5, 0.05, '#c9cdcd', yaw)
  b.box(x, 0.48, z, len - 0.2, 0.06, 0.1, steel, yaw)
  for (const e of [-1, 1]) b.box(x + c * e * (len / 2 - 0.1), 0.45, z - s * e * (len / 2 - 0.1), 0.06, 0.5, 0.4, steel, yaw)
}

// Glass room fronts along a wall face (face local +z points into the corridor).
function glassFronts(face, span, floor, roomW = 3.6) {
  const { partition, frost, granite } = opdInterior
  const n = Math.max(1, Math.floor(span / roomW))
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * span / n
    face.box(x, floor + 1.35, 0.06, span / n - 0.5, 2.7, 0.05, partition)
    face.box(x, floor + 1.2, 0.09, span / n - 0.5, 0.5, 0.02, frost)
    face.box(x - span / n / 2, floor + 1.5, 0.12, 0.5, 3.0, 0.24, granite)
    face.box(x - span / n / 2, floor + 1.25, 0.25, 0.52, 0.12, 0.02, '#e3b82d')
  }
}

function opdInteriors(b, main, wing, kit) {
  const { atrium } = outpatientLayout, { cream, runner, rail, granite } = opdInterior
  const fh = (main.h - 0.24) / main.levels
  const ax = atrium.x, az = atrium.z, S = atrium.ring, V = atrium.void
  // Solid rooms fill the main block around the atrium square.
  const t = 0.45, x0 = main.x - main.w / 2 + t, x1 = main.x + main.w / 2 - t
  const z0 = main.z - main.d / 2 + t, z1 = main.z + main.d / 2 - t, fill = '#ece9e1'
  const fills = [[x0, ax - S, z0, z1], [ax + S, x1, z0, z1], [ax - S, ax + S, az + S, z1]]
  for (const [a, c, e, f] of fills) b.box((a + c) / 2, (0.24 + main.h) / 2, (e + f) / 2, c - a, main.h - 0.24, f - e, fill)
  // Hall floor and the tan runner from the lobby to the centre.
  b.box(ax, 0.25, az, 2 * S, 0.03, 2 * S, cream)
  b.box(ax, 0.268, az - S / 2, 2.4, 0.01, S, runner)
  b.part('round', ax, 0.27, az, 4.2, 0.01, 4.2, runner)
  b.part('round', ax, 0.274, az, 3.2, 0.01, 3.2, cream)
  // Galleries on each upper floor: a 16-sided ring slab with corner fills.
  const N = 16, rm = (V + S) / 2, chord = 2 * S * Math.tan(Math.PI / N)
  for (let f = 1; f < main.levels; f++) {
    const y = 0.24 + f * fh
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) * 2 * Math.PI / N, sx = Math.sin(a), sz = Math.cos(a)
      b.box(ax + sx * rm, y - 0.18, az + sz * rm, chord, 0.36, S - V, '#f2efe8', a)
      b.box(ax + sx * (V + 0.02), y - 0.1, az + sz * (V + 0.02), 2 * V * Math.tan(Math.PI / N) + 0.05, 0.5, 0.06, '#e2ddd2', a)
      // Grey ornamental railing at the void edge.
      const rx = ax + sx * (V + 0.15), rz = az + sz * (V + 0.15), rw = 2 * (V + 0.15) * Math.tan(Math.PI / N)
      b.box(rx, y + 1.0, rz, rw, 0.07, 0.07, rail, a)
      b.box(rx, y + 0.12, rz, rw, 0.05, 0.05, rail, a)
      for (const d of [-1, 1]) b.box(rx, y + 0.56, rz, rw * 0.98, 0.04, 0.03, rail, a, 0, d * 0.52)
    }
    for (const cx of [-1, 1]) for (const cz of [-1, 1])
      b.box(ax + cx * (S - 1.3), y - 0.18, az + cz * (S - 1.3), 2.6, 0.36, 2.6, '#f2efe8')
  }
  // White columns ring the void on every floor; granite pillars by the lobby.
  for (let f = 0; f < main.levels; f++) {
    const y = 0.24 + f * fh
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) * Math.PI / 6
      b.part('round', ax + Math.sin(a) * (V + 0.55), y + (fh - 0.36) / 2, az + Math.cos(a) * (V + 0.55), 0.7, fh - 0.36, 0.7, '#f7f5ef')
    }
  }
  for (const sx of [-1, 1]) {
    b.box(ax + sx * (S - 1.0), 0.24 + (fh - 0.36) / 2, az - S + 1.0, 0.9, fh - 0.36, 0.9, granite)
    b.box(ax + sx * (S - 1.0), 1.6, az - S + 1.0, 0.94, 0.14, 0.94, '#e3b82d')
  }
  // Glass rooms on the atrium faces of the fill, every floor.
  for (let f = 0; f < main.levels; f++) {
    const y = 0.24 + f * fh + (f ? 0.02 : 0.04)
    glassFronts(b.at(ax - S, az, Math.PI / 2), 2 * S - 1, y)
    glassFronts(b.at(ax + S, az, -Math.PI / 2), 2 * S - 1, y)
    glassFronts(b.at(ax, az + S, Math.PI), 2 * S - 1, y)
  }
  // Waiting benches and a help desk on the hall floor.
  for (const [x, z, yaw] of [[-4.2, -2.6, 0], [4.2, -2.6, 0], [-6.4, 2.5, Math.PI / 2], [6.4, 2.5, -Math.PI / 2], [0, 5.9, Math.PI]])
    waitingBench(b, ax + x, az + z, yaw, 5)
  b.box(ax + 5.4, 0.55, az - 5.6, 3.2, 1.0, 0.8, '#8a5a3c')
  b.box(ax + 5.4, 1.07, az - 5.6, 3.4, 0.06, 1.0, '#d8cbb0')
  // Lobby along the wing: cream floor, runner, glass rooms on the back wall, benches.
  const wz0 = wing.z - wing.d / 2 + t, wz1 = wing.z + wing.d / 2 - t, wx0 = wing.x - wing.w / 2 + t, wx1 = wing.x + wing.w / 2 - t
  b.box(wing.x, 0.25, wing.z, wing.w - 2 * t, 0.03, wing.d - 2 * t, cream)
  b.box(wing.x, 0.268, wing.z, wing.w - 3, 0.01, 1.4, runner)
  for (const [a, c] of [[wx0, ax - S], [ax + S, wx1]]) glassFronts(b.at((a + c) / 2, wz1, Math.PI), c - a - 0.4, 0.27)
  for (let x = wx0 + 3; x < wx1 - 3; x += 6.5) if (Math.abs(x - outpatientLayout.entrance[0]) > 4) waitingBench(b, x, wz0 + 0.45, 0, 4)
  // Skylight under the dome, seen from the atrium floor.
  kit.walkCover('opd-atrium')
  b.part('round', ax, main.h + 0.25, az, 2 * V + 0.4, 0.05, 2 * V + 0.4, '#bcd3d8')
  kit.walkCover(null)
}

export function buildOutpatient(b, kit, p) {
  const { main, wing, core, front, entrance, atrium } = outpatientLayout
  const fh = (main.h - 0.24) / main.levels
  const S = atrium.ring
  // Main block: hollow tiers, open to the lobby across the atrium front.
  const mt = b.at(main.x, main.z)
  const hallGap = [-(atrium.x + S - main.x), -(atrium.x - S - main.x)]
  for (let f = 0; f < main.levels; f++)
    shellTier(mt, main.w, main.d, 0.24 + f * fh, fh, granite, 3.96, f ? {} : { 2: hallGap })
  // Roof slabs around the atrium void, then the parapet.
  const ax = atrium.x - main.x, az = atrium.z - main.z
  const rx0 = -main.w / 2, rx1 = main.w / 2, rz0 = -main.d / 2, rz1 = main.d / 2
  for (const [a, c, e, f] of [[rx0, ax - S, rz0, rz1], [ax + S, rx1, rz0, rz1], [ax - S, ax + S, az + S, rz1], [ax - S, ax + S, rz0, Math.max(rz0, az - S)]])
    if (c - a > 0.2 && f - e > 0.2) roofSlab(mt.at((a + c) / 2, (e + f) / 2), c - a + 0.35, f - e + 0.35, main.h)
  for (const [wallFace, span] of edges(mt, main.w, main.d)) roofEdge(wallFace, span, main.h, 0.65, granite.stripe, granite.coping)
  // Wing: hollow ground floor (door on the front, opening into the atrium), solid above.
  const wt = b.at(wing.x, wing.z), wfh = (wing.h - 0.24) / wing.levels
  const door = entrance[0] - wing.x
  shellTier(wt, wing.w, wing.d, 0.24, wfh, outpatientColors, 3.75, {
    2: [-door - 2.6, -door + 2.6, 3.1],
    0: [atrium.x - S - wing.x, atrium.x + S - wing.x],
  })
  kit.walkCover('opd-lobby')
  for (let f = 1; f < wing.levels; f++) floorTier(wt, wing.w, wing.d, 0.24 + f * wfh, wfh, outpatientColors, 3.75)
  wardRoof(wt, wing.w, wing.d, wing.h, outpatientColors.stripe, outpatientColors.coping)
  kit.walkCover(null)
  opdInteriors(b, main, wing, kit)
  // A ribbed glass dome over the atrium.
  kit.walkCover('opd-atrium')
  const dome = b.at(atrium.x, atrium.z)
  dome.part('round', 0, main.h + 0.75, 0, 11.2, 1.5, 11.2, '#d9d3c4')
  dome.part('dome', 0, main.h + 1.5, 0, 10, 4.2, 10, '#9fb6bb')
  for (let i = 0; i < 8; i++) dome.box(0, main.h + 3.2, 0, 0.12, 3.4, 10.1, '#e7e3d8', i * Math.PI / 8, 0, 0)
  kit.walkCover(null)
  plantRoom(b, core, main.h, '#9d8679')
  for (const x of [-17.3, -8.5, 12.2, 22.2]) rooftopVent(b.at(x, 5.58), main.h)
  // Covered entrance with its glass doors folded open.
  const porch = b.at(entrance[0], front - 0.03, Math.PI)
  porch.box(0, 0.12, 2, 20.2, 0.20, 5.4, '#bcae9b')
  coveredEntrance(porch, 15.2, 3.2, 3.74, '#9c7166', 0.23, false)
  for (const offset of [-4, 4]) {
    kit.light?.(p.x + entrance[0] + offset, 3.72, p.z + front - 1.5, 'building')
    kit.light?.(p.x + atrium.x + offset, 3.8, p.z + atrium.z - atrium.ring + .45, 'building')
  }
  for (const sd of [-1, 1]) {
    porch.box(sd * 2.25, 1.55, 0.35, 0.05, 2.6, 1.0, '#c9d6d6', sd * 0.9)
    porch.box(sd * 2.6, 1.55, 0.0, 0.12, 2.7, 0.12, '#a4b8b7')
  }
}

// Tall pointed (ogee) portal framing the main hospital entrance, as photographed.
function ogeePortal(b, w, h) {
  const depth = 1.4
  b.part('pointedOpening', 0, h / 2, 0, w, h, depth, '#cdbb9c')
  b.part('pointedOpening', 0, h / 2, depth / 2 + 0.05, w + 0.5, h + 0.3, 0.12, maroon)
  for (const side of [-1, 1]) {
    b.box(side * (w / 2 + 0.35), h / 2, 0, 0.7, h, depth + 0.3, '#c2ad8d')
    b.box(side * (w / 2 + 0.35), 0.4, 0, 1.0, 0.8, depth + 0.6, '#9f8c74')
  }
  b.box(0, h + 0.25, 0, w + 1.6, 0.5, depth + 0.4, maroon)
}

// Elongated pointed panel of red brick set into the granite frontage.
function lozengePanel(b, h) {
  const w = 2.3
  b.box(0, 3.4 + h / 2, 0.05, w + 0.36, h + 0.24, 0.06, '#e3d8c4')
  b.part('brick', 0, 3.4 + h / 2, 0.14, w, h, 0.16, '#a5523f')
  b.box(0, 3.4 + h + 0.02, 0.14, w * 0.71, w * 0.71, 0.16, '#a5523f', 0, 0, Math.PI / 4)
}

// Two-storey annex with a rounded north end, brick pointed panels and a white
// gabled canopy on its forecourt face. An octagonal pavilion stands on its roof.
function westAnnex(b) {
  const { x, z, w, d, h, capR } = hospitalAnnex
  const a = b.at(x, z)
  const levels = 2, floor = (h - 0.24) / levels
  for (let i = 0; i < levels; i++) floorTier(a, w, d, 0.24 + i * floor, floor, westColors, 3.6)
  wardRoof(a, w, d, h, westColors.stripe, westColors.coping)
  // Rounded north end in banded granite.
  const cap = a.at(0, -d / 2)
  cap.part('round', 0, h / 2 + 0.12, 0, capR * 2, h - 0.24, capR * 2, westColors.wall)
  for (let i = 1; i <= levels; i++) cap.part('round', 0, 0.24 + i * floor - 0.3, 0, capR * 2 + 0.3, 0.55, capR * 2 + 0.3, westColors.stripe)
  for (let j = 0; j < 10; j++) {
    const t = Math.PI * (0.5 + j / 9)
    for (let i = 0; i < levels; i++)
      cap.box(Math.cos(t) * (capR + 0.04), 0.24 + i * floor + floor * 0.52, Math.sin(t) * (capR + 0.04), 0.1, floor * 0.48, 1.4, westColors.glass, -t + Math.PI / 2)
  }
  cap.part('round', 0, h + 0.3, 0, capR * 2 + 0.5, 0.6, capR * 2 + 0.5, maroon)
  cap.part('round', 0, h + 0.62, 0, capR * 2 - 0.4, 0.05, capR * 2 - 0.4, '#a8a69c')
  // Forecourt face: 2 x 2 brick pointed panels and the gabled entrance canopy.
  const face = a.at(-w / 2, 0, -Math.PI / 2)
  for (const px of [9, 13.2]) for (const y of [1.2, 4.9]) brickPanel(face.at(px, 0.02), y, 2.9)
  const canopy = face.at(-1.5, 0)
  entryGlazing(canopy.at(0, 0.06), 5.2, 0.28)
  canopy.box(0, 0.12, 3.2, 10.2, 0.22, 6.6, '#b9ad9d')
  for (const s of [-1, 1]) {
    for (const zz of [1.2, 5.8]) canopy.box(s * 4.2, 1.85, zz, 0.32, 3.7, 0.32, '#f1efe8')
    canopy.box(s * 2.35, 4.25, 3.4, 5.1, 0.28, 7.2, '#f4f2ec', 0, 0, -s * 0.42)
    canopy.box(s * 2.35, 4.05, 3.4, 5.0, 0.12, 7.0, '#d9d6cc', 0, 0, -s * 0.42)
  }
  canopy.box(0, 5.3, 3.4, 0.36, 0.36, 7.4, '#f4f2ec')
  pavilion(b.at(hospitalPavilion.x, hospitalPavilion.z), hospitalPavilion.r, h)
}

// Octagonal glazed pavilion under a wide pyramidal roof, as in the reel aerials.
function pavilion(b, r, base) {
  b.part('round', 0, base + 0.25, 0, r * 2 + 0.6, 0.5, r * 2 + 0.6, '#cfc6b3')
  b.part('cylinder', 0, base + 2.0, 0, r * 2 - 0.6, 3.0, r * 2 - 0.6, '#5f7880')
  for (let j = 0; j < 8; j++) {
    const t = j * Math.PI / 4 + Math.PI / 8
    b.box(Math.cos(t) * (r - 0.25), base + 2.0, Math.sin(t) * (r - 0.25), 0.35, 3.1, 0.35, '#efede6')
  }
  b.part('cylinder', 0, base + 3.65, 0, r * 2 + 0.2, 0.3, r * 2 + 0.2, '#e7e3d8')
  b.part('cone', 0, base + 5.0, 0, r * 2 + 2.4, 2.6, r * 2 + 2.4, '#8d9796', Math.PI / 8)
  b.part('cone', 0, base + 6.6, 0, 2.2, 1.0, 2.2, '#7b8584', Math.PI / 8)
  b.cylinder(0, base + 7.3, 0, 0.12, 0.8, 0.12, '#c9b46a')
}

function brickPanel(b, y, h) {
  const w = 2.3
  b.box(0, y + h / 2, 0.05, w + 0.36, h + 0.24, 0.06, '#e3d8c4')
  b.part('brick', 0, y + h / 2, 0.14, w, h, 0.16, '#a5523f')
  b.box(0, y + h + 0.02, 0.14, w * 0.71, w * 0.71, 0.16, '#a5523f', 0, 0, Math.PI / 4)
}

// Red-brick forecourt with marked bays and the circular garden.
function forecourt(b) {
  const { x0, x1, z0, z1 } = hospitalForecourt
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0
  b.box(cx, 0.1, cz, w, 0.16, d, '#a8604e')
  for (let i = 0; i < Math.floor(d / 1.5); i++) b.box(cx, 0.185, z0 + 0.75 + i * 1.5, w - 0.3, 0.012, 0.7, '#b8705c')
  for (let i = 0; i < 14; i++) b.box(-69.3 + 2.6, 0.2, -18.9 + i * 2.75, 0.1, 0.012, 4.6, '#efe9da', Math.PI / 2)
  for (let i = 0; i < 7; i++) b.box(-79.5 - 2.6, 0.2, -18.9 + i * 2.75, 0.1, 0.012, 4.6, '#efe9da', Math.PI / 2)
  // Lamp posts and parking signs along the bays.
  for (const zz of [-12, 4, 18]) {
    b.cylinder(-74.5, 2.6, zz, 0.16, 5.2, 0.16, '#6f7672')
    b.box(-74.5, 5.25, zz, 0.6, 0.18, 0.3, '#59625e')
  }
  for (const zz of [-6, 10]) {
    b.cylinder(-66.9, 1.1, zz, 0.07, 2.2, 0.07, '#565e5b')
    b.box(-66.9, 2.2, zz, 0.06, 0.55, 0.55, '#2f5d9a')
  }
  const { x, z, r } = hospitalGarden
  b.part('round', x, 0.32, z, r * 2, 0.34, r * 2, '#6f8d4f')
  for (let j = 0; j < 36; j++) {
    const t = j * Math.PI * 2 / 36
    b.box(x + Math.cos(t) * (r + 0.1), 0.38, z + Math.sin(t) * (r + 0.1), 0.32, 0.4, r * 0.19, j % 2 ? '#eef0ea' : '#3f7fb8', -t)
  }
  for (const [dx, dz, s] of [[-2.6, -2, 5.4], [2.4, 2.4, 6.2], [-1.4, 3.4, 4.6], [2.8, -3.2, 4.8], [0, 0, 6.8]]) {
    b.cylinder(x + dx, s * 0.25, z + dz, s * 0.1, s * 0.5, s * 0.1, '#7b6f58')
    b.part('crown', x + dx, s * 0.72, z + dz, s * 0.95, s * 0.8, s * 0.95, '#4f7647')
    b.part('crown', x + dx + s * 0.18, s * 0.86, z + dz - s * 0.1, s * 0.6, s * 0.5, s * 0.6, '#64895a')
  }
}
