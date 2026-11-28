import {
  hospitalConnectors, hospitalEast, hospitalLayout, hospitalTower, hospitalWest,
  medicalLayout, outpatientLayout,
} from './clinical-layouts.js'
import { edges, entranceSteps, entryGlazing, roofEdge, roofSlab, waterTank, windowBay } from './block-details.js'

const redTrim = '#a25d5a'
const lightConcrete = '#e9e5db'
const darkMetal = '#51606b'
const westColors = { wall: '#cfc4b4', stripe: '#766e6c', frame: '#b7c2ba', glass: '#5c6d70' }
const eastColors = { wall: '#d3c7ba', stripe: '#9a6861', frame: '#b7beb7', glass: '#567078' }
const linkColors = { wall: '#e5ddd2', stripe: '#a49686', frame: '#bdc9c6', glass: '#547179' }
const medicalColors = { wall: '#e6e1d7', stripe: '#88a4af', frame: '#b2c6c8', glass: '#42616d' }
const outpatientColors = { wall: '#ddd3bd', stripe: '#ac8876', frame: '#b8c8c2', glass: '#4c6d72' }

function floorTier(b, w, d, bottom, h, colors, pitch = 3.72) {
  const { wall, stripe, frame, glass } = colors
  if (bottom === 0.24) b.box(0, 0.118, 0, w + 0.16, 0.236, d + 0.16, '#aeaa9f')
  b.box(0, bottom + h / 2, 0, w, h, d, wall)
  for (const [facade, span] of edges(b, w, d)) {
    const count = Math.max(2, Math.round((span - 1.1) / pitch))
    const bay = (span - 0.6) / count
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * bay
      windowBay(facade, x, bottom + h * 0.54, bay * 0.73, h * 0.51, 3, glass, frame)
      if (i < count - 1) facade.box(x + bay / 2, bottom + h / 2, 0.095, 0.18, h - 0.55, 0.27, wall)
    }
    facade.box(0, bottom + h - 0.32, 0.18, span + 0.8, 0.57, 0.48, stripe)
    facade.box(0, bottom + h + 0.025, 0.25, span + 0.84, 0.112, 0.4, '#ded5c7')
  }
}

function wardRoof(b, w, d, y, stripe) {
  roofSlab(b, w + 0.35, d + 0.35, y)
  for (const [wall, span] of edges(b, w, d)) roofEdge(wall, span, y, 0.65, stripe, '#d7cdbd')
}

function steppedWard(b, tiers, colors) {
  let bottom = 0.24
  for (const [i, tier] of tiers.entries()) {
    const { x, z, w, d, h } = tier
    const t = b.at(x, z)
    floorTier(t, w, d, bottom, h, colors)
    bottom += h
    if (i === tiers.length - 1) wardRoof(t, w, d, bottom, colors.stripe)
  }
}

function rectangularWard(b, zone, colors, pitch) {
  const { x, z, w, d, h, levels } = zone
  const t = b.at(x, z)
  const floorHeight = (h - 0.24) / levels
  for (let i = 0; i < levels; i++)
    floorTier(t, w, d, 0.24 + i * floorHeight, floorHeight, colors, pitch)
  wardRoof(t, w, d, h, colors.stripe)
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
  for (const link of hospitalConnectors) rectangularWard(b, link, linkColors)
  glazedCorner(b)
  hospitalStairs(b)

  coveredEntrance(b.at(porch.x, porch.z), porch.w, 2.6, 3.64, redTrim, 0.28)
  b.box(entrance[0], 0.116, entrance[1], 18.4, 0.2, 5.69, '#bcae9d')
  entranceSteps(b.at(porch.x, porch.z + 2.15), 13.8, 0.34, 2)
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

export function buildMedical(b) {
  const { main, wing, core, entrance } = medicalLayout
  rectangularWard(b, main, medicalColors, 3.5)
  rectangularWard(b, wing, linkColors, 3.72)
  plantRoom(b, core, main.h, '#7899a7')
  for (const x of [-28.1, -17.4, -9.6]) rooftopVent(b.at(x, main.z - 0.14), main.h)
  waterTank(b.at(19.15, 9.5), wing.h)
  coveredEntrance(b.at(entrance[0], wing.z + wing.d / 2), 7.3, 1.27, 3.55, '#7596a7', 0.21)
}

export function buildOutpatient(b) {
  const { main, wing, core, front, entrance } = outpatientLayout
  rectangularWard(b, main, linkColors, 3.96)
  rectangularWard(b, wing, outpatientColors, 3.75)
  plantRoom(b, core, main.h, '#9d8679')
  for (const x of [-17.3, -8.5, 12.2, 22.2]) rooftopVent(b.at(x, 5.58), main.h)
  const porch = b.at(entrance[0], front - 0.03, Math.PI)
  porch.box(0, 0.12, 2, 20.2, 0.20, 5.4, '#bcae9b')
  coveredEntrance(porch, 15.2, 3.2, 3.74, '#9c7166', 0.23)
}
