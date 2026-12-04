import {
  blockALayout, blockEArrays, blockELayout, blockERoofRooms, blockEWings,
  blockFArrays, blockFLayout, blockFRoofRooms, blockNLayout, courtWings,
} from './teaching-layouts.js'
import { edges, entranceSteps, openEntryGlazing, passageFloor, roofEdge, roofSlab, waterTank, windowBay, wingWithPassages } from './block-details.js'
import { solarRow } from './roof-details.js'
import { stairTower } from './stair-tower.js'

const white = '#f0ede5'
const plaster = '#e6e3d8'
const trim = '#5d97b5'
const slab = '#bcb8aa'
const galleryGlass = '#466770'

function windowsAcross(b, span, y, h, spacing = 3.65, glass = galleryGlass) {
  const bays = Math.max(1, Math.round(span / spacing))
  const pitch = span / bays
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5 - bays / 2) * pitch
    windowBay(b, x, y, pitch * 0.66, h, 3, glass)
  }
}

function roofRoom(b, w, d, y, { height = 2.65, cap = false, walls = white } = {}) {
  b.box(0, y + height / 2, 0, w, height, d, walls)
  windowBay(b.at(0, d / 2), 0, y + height * 0.61, w * 0.47, height * 0.37, 3, '#576b6d')
  roofSlab(b, w + 0.18, d + 0.18, y + height)
  if (cap) {
    for (const side of [-1, 1])
      b.box(side * w / 4, y + height + 0.42, 0, w * 0.55, 0.22, d + 0.52, '#d6e1df', 0, 0, -side * 0.16)
  } else {
    roofEdge(b.at(0, d / 2), w, y + height, 0.37)
  }
}

// Block A houses the Scholarship Cell (on-site photograph, December 2026,
// references/onsite/photos/04): three storeys of white piers framing blue
// pointed-arch bays, each with a barred window low in the arch, blue lines along
// the slab edges and the parapet, and a navy SCHOLARSHIP CELL board above the
// ground-floor door on the court side facing the Administration Block (+x).
export const blockAFacade = { floors: 3, floor: 3.6, plinth: 0.3, bay: 3.1, door: blockALayout.door }
const archBlue = '#3d8fd6'
const lineBlue = '#2f7fcf'

export function buildBlockA(b, { w, d, h }) {
  const { floors, floor, plinth, bay: pitch, door } = blockAFacade
  b.box(0, plinth / 2, 0, w + 0.5, plinth, d + 0.6, '#bcb9af')
  b.box(0, (h + plinth) / 2, 0, w, h - plinth, d, white)
  for (const [side, span, index] of edges(b, w, d).map((e, i) => [...e, i])) {
    const bays = Math.max(1, Math.round((span - 1.2) / pitch)), step = (span - 1.2) / bays
    for (let level = 0; level < floors; level++) {
      const y0 = plinth + level * floor
      for (let i = 0; i < bays; i++) {
        const x = -span / 2 + 0.6 + (i + 0.5) * step
        // The +x elevation is index 1; its frame x runs opposite to building z.
        const isDoor = index === 1 && level === 0 && Math.abs(-x - door.lz) < step / 2
        const yc = y0 + floor * 0.48, ah = floor * 0.8, aw = step * 0.74
        if (isDoor) {
          side.box(x, y0 + 1.4, 0.04, door.width, 2.8, 0.06, '#2c3a40')
          side.part('pointedOpening', x, yc, 0.12, aw, ah, 0.14, white)
          side.box(x, y0 + 2.95, 0.07, door.width, 0.5, 0.05, archBlue)
          for (let s = 0; s < 2; s++) side.box(x, plinth - 0.08 - s * 0.11, 0.55 + s * 0.4, door.width + 0.8, 0.12, 0.42 + s * 0.4, '#b9b5aa')
          continue
        }
        side.box(x, yc, 0.04, aw * 0.84, ah * 0.94, 0.05, archBlue)
        side.part('pointedOpening', x, yc, 0.12, aw, ah, 0.14, white)
        // Barred window in the lower half of the arch.
        const gw = aw * 0.62, gh = ah * 0.44, gy = y0 + floor * 0.36
        side.box(x, gy, 0.08, gw, gh, 0.04, galleryGlass)
        for (let c = 0; c <= 4; c++) side.box(x + (c / 4 - 0.5) * gw, gy, 0.11, 0.045, gh, 0.04, '#e9ecea')
        for (const t of [-0.5, 0, 0.5]) side.box(x, gy + t * gh, 0.11, gw, 0.045, 0.04, '#e9ecea')
        // Pier between bays.
        side.box(x - step / 2, y0 + floor / 2, 0.1, 0.32, floor, 0.2, white)
      }
      side.box(span / 2 - 0.3, y0 + floor / 2, 0.1, 0.32, floor, 0.2, white)
      if (level) {
        // Slab edge with its blue line.
        side.box(0, y0 - 0.02, 0.28, span + 0.3, 0.26, 0.56, '#f3f2ec')
        side.box(0, y0 - 0.02, 0.57, span + 0.3, 0.1, 0.03, lineBlue)
      }
    }
    side.box(0, h - 0.5, 0.22, span + 0.3, 0.12, 0.44, '#f3f2ec')
    side.box(0, h - 0.5, 0.45, span + 0.3, 0.09, 0.03, lineBlue)
  }
  roofSlab(b, w + 0.14, d, h)
  for (const [side, span] of edges(b, w, d)) roofEdge(side, span, h, 0.62)
  roofRoom(b.at(3.25, 18), 4.45, 5.4, h, { height: 1.94 })
  waterTank(b.at(-3, 14), h)
}

// Recessed glazing and extended slab edges, with either flat or panelled rails.
function corridor(b, width, deck, floors, { inset = 1.45, panels = false, diamonds = false, ends = false, rails = true, passage } = {}) {
  const rise = (deck - 0.24) / floors
  const count = Math.max(1, Math.round(width / 3.94))
  const bay = width / count
  const back = b.at(0, -inset)
  for (let level = 0; level < floors; level++) {
    const y = 0.24 + level * rise
    b.box(0, y - 0.08, -inset / 2, width + 0.10, 0.23, inset + 0.22, slab)
    if (level && rails) {
      b.box(0, y + 0.49, -0.06, width + 0.10, 0.78, 0.28, white)
      b.box(0, y + 0.92, 0.035, width + 0.13, 0.074, 0.22, trim)
    }
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * bay
      const clearWindow = level === 0 && passage && Math.abs(x - passage.x) < passage.width / 2 + bay * .39
      if (!clearWindow) {
        if (ends && (i === 0 || i === count - 1)) back.box(x, y + 1.4, 0.04, bay * 0.86, 2.8, 0.09, '#34474b')
        else windowBay(back, x, y + rise * 0.57, bay * 0.73, rise * 0.43)
      }
      const pier = x - bay / 2 + 0.16
      if ((!ends || i === 0 || i === count - 1) &&
        (level || !passage || Math.abs(pier - passage.x) >= passage.width / 2 + .17))
        b.box(pier, y + rise / 2, -0.11, 0.31, rise, 0.41, white)
      if (level && panels) {
        for (const dx of [-bay * 0.26, 0, bay * 0.26])
          b.box(x + dx, y + 0.49, 0.092, bay * 0.18, 0.48, 0.035, '#cccac1')
      }
      if (level && diamonds) b.box(x, y + 0.52, 0.125, 0.37, 0.37, 0.047, trim, 0, 0, Math.PI / 4)
    }
    b.box((width - 0.26) / 2, y + rise / 2, -0.11, 0.31, rise, 0.41, white)
  }
}

// Courtyards follow the reel of the 2026 courtyard badminton tournament
// (Instagram, @integralitesx) and the 2007 Commons "Classrooms" photograph.
// Open galleries on every floor have square piers and parapets with pairs of
// blue diamond tiles. A semicircular stair projects into the court, and a
// worn-grass floor carries painted badminton lines, hedges and potted plants.
export const courtGalleryDepth = 2.1
const tile = '#4f8fc7'
const grass = '#8f9a63'

function courtGallery(b, span, deck, floors, depth, passage) {
  const rise = (deck - 0.24) / floors
  const bays = Math.max(1, Math.round(span / 3.9))
  const bay = span / bays
  for (let level = 0; level <= floors; level++) {
    const y = 0.24 + level * rise
    if (level > 0) {
      b.box(0, y - 0.1, depth / 2, span, 0.26, depth, slab)
      b.box(0, y - 0.1, depth + 0.02, span + 0.04, 0.28, 0.08, trim)
    }
    if (level === 0 || level === floors) continue
    b.box(0, y + 0.5, depth - 0.1, span, 0.84, 0.18, white)
    b.box(0, y + 0.95, depth - 0.1, span + 0.05, 0.07, 0.24, trim)
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5 - bays / 2) * bay
      for (const dx of [-0.17, 0.17]) b.box(x + dx * bay, y + 0.5, depth + 0.005, 0.42, 0.42, 0.04, tile, 0, 0, Math.PI / 4)
    }
  }
  for (let i = 0; i <= bays; i++) {
    const x = -span / 2 + i * bay
    const bottom = passage && Math.abs(x - passage.x) < passage.width / 2 + .22 ? 3.45 : .12
    b.box(x, (deck - .12 + bottom) / 2, depth - 0.2, 0.42, deck - .12 - bottom, 0.42, white)
  }
}

function semicircularStair(b, deck, floors) {
  const rise = (deck - 0.24) / floors, r = 2.7
  for (let level = 0; level < floors; level++) {
    const y = 0.24 + level * rise
    b.part('round', 0, y + rise / 2, 0, r * 2 - 0.5, rise - 0.3, r * 2 - 0.5, '#d7dbd8')
    b.part('round', 0, y + rise - 0.42, 0, r * 2 + 0.04, 0.14, r * 2 + 0.04, trim)
    b.part('round', 0, y + rise - 0.12, 0, r * 2 + 0.1, 0.26, r * 2 + 0.1, white)
    for (let j = 0; j < 12; j++) {
      const t = (j / 11) * Math.PI
      b.box(Math.cos(t) * r, y + rise + 0.05, Math.sin(t) * r, 0.05, 0.62, 0.05, '#c8ccc8')
    }
  }
}

function badminton(b, along, y) {
  const L = 13.4, W = 6.1, t = 0.06, line = '#f1efe6'
  const box = (x, z, w, d) => along ? b.box(x, y, z, w, 0.012, d, line) : b.box(z, y, x, d, 0.012, w, line)
  for (const s of [-1, 1]) {
    box(0, s * L / 2, W, t); box(s * W / 2, 0, t, L); box(s * (W / 2 - 0.46), 0, t, L)
    box(0, s * 1.98, W, t); box(0, s * (L / 2 - 0.76), W, t)
    box(0, s * (L / 2 + 1.98) / 2, t, L / 2 - 1.98)
  }
  const post = (x, z) => along ? [x, z] : [z, x]
  for (const s of [-1, 1]) {
    const [px, pz] = post(s * (W / 2 + 0.2), 0)
    b.cylinder(px, 0.78, pz, 0.07, 1.55, 0.07, '#4a4f50')
  }
  if (along) b.box(0, 1.33, 0, W + 0.3, 0.76, 0.02, '#e3e6e3')
  else b.box(0, 1.33, 0, 0.02, 0.76, W + 0.3, '#e3e6e3')
}

function courtFloor(b, opening, deck, passage, stairOffset = 0) {
  const { w, d, z } = opening
  const c = b.at(0, z)
  const g = courtGalleryDepth
  c.box(0, 0.14, 0, w, 0.26, d, '#bfbeb0')
  const iw = w - 2 * (g + 0.9), id = d - 2 * (g + 0.9)
  c.box(0, 0.285, 0, iw, 0.03, id, grass)
  for (const [x, zz, s] of [[-0.25, 0.2, 0.35], [0.22, -0.18, 0.28], [0.05, 0.3, 0.22]])
    c.part('round', x * iw, 0.302, zz * id, s * Math.min(iw, id), 0.01, s * Math.min(iw, id) * 0.8, '#a39d74')
  badminton(c, w < d, 0.31)
  const longest = Math.max(w, d)
  let stair = false
  for (const [index, [edge, span]] of edges(c, w, d).entries()) {
    const facing = edge.at(0, 0, Math.PI)
    const portal = index === 0 ? { ...passage, x: -passage.x } : undefined
    corridor(facing, span - 0.14, deck, 5, { inset: 0.56, rails: false, passage: portal })
    courtGallery(facing, span - 0.14, deck, 5, g, portal)
    roofEdge(facing, span, deck)
    // Hedge and potted plants along the gallery edge.
    const n = Math.floor(span / 2.4)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * span / n - span / 2
      if (Math.abs(x) < 2.2 || Math.abs(x) > span / 2 - g - 1) continue
      if (i % 4 === 1) {
        facing.cylinder(x, 0.45, g + 0.5, 0.55, 0.6, 0.55, '#b4704f')
        facing.part('crown', x, 1.1, g + 0.5, 0.9, 1.0, 0.9, '#5d8a4e')
      } else facing.part('bush', x, 0.6, g + 0.55, 1.9, 0.75, 0.75, '#5f8649')
    }
    if (!stair && span >= longest - 0.01) {
      semicircularStair(facing.at(stairOffset, g + 0.6), deck, 5)
      stair = true
    }
  }
}

const blockEPassage = { x: 0, width: 4.35, head: 3.5 }
const blockFPassage = { x: .4, width: 4.8, head: 3.48 }

export function buildBlockE(b) {
  const { w, d, deck, yaw, front, court: opening, tower, landings } = blockELayout
  const court = b.at(0, 0, yaw)
  const rearDepth = 1.8
  for (const [i, { x, z, w, d }] of blockEWings.entries()) {
    const root = court.at(x, z)
    if (i < 4) {
      // Leave room for the recessed side and courtyard windows.
      const wInset = i < 2 ? 1.36 + 0.55 : 0
      const offsetX = i < 2 ? -Math.sign(x) * 0.405 : 0
      const zInset = i < 2 ? rearDepth : 0.56 + (i === 2 ? rearDepth : 0)
      const offsetZ = i === 2 ? (rearDepth - 0.56) / 2 : i < 2 ? rearDepth / 2 : 0.28
      const core = root.at(offsetX, offsetZ)
      if (i === 3) wingWithPassages(core, w - wInset, d - zInset, 0, deck, plaster, [blockEPassage])
      else core.box(0, deck / 2, 0, w - wInset, deck, d - zInset, plaster)
    } else if (i < 6) root.box(0, deck / 2, 0, w, deck, d, white)
    roofSlab(root, w, d, deck)
  }
  courtFloor(court, opening, deck, blockEPassage)
  passageFloor(court, blockEPassage.width, opening.z + opening.d / 2 - .08, front, .43)
  for (const side of [-1, 1]) {
    const x = side * tower.x
    court.box(x, deck / 2, 30.12, tower.w - 0.08, deck, 1.51, plaster)
    stairTower(court, x, tower, landings)
    const flank = court.at(side * 17.8, front + 0.03)
    for (let level = 0; level < 5; level++)
      windowBay(flank, 0, 2.45 + level * 4.08, 2.1, 1.62)
    roofEdge(flank, 5.98, deck)
    const sideFace = court.at(side * w / 2, -3.5, side * Math.PI / 2)
    corridor(sideFace, 66.55, deck, 5, { inset: 1.36 })
    roofEdge(court.at(side * w / 2, 0, side * Math.PI / 2), d, deck)
  }
  const rear = court.at(0, -d / 2, Math.PI)
  corridor(rear, w - 1.8, deck, 5, { inset: rearDepth, diamonds: true, ends: true })
  roofEdge(rear, w, deck)

  const bFront = court.at(0, front)
  const pitch = deck / 5
  const span = 17.24
  for (let i = 0; i < 5; i++) {
    const y = i * pitch
    const depth = i ? 2.35 : 4.15
    bFront.box(0, y + 0.22, -depth / 2, span, 0.42, depth + 0.13, white)
    const back = bFront.at(0, -depth - 1.22)
    if (i) back.box(0, y + pitch / 2, 0, span, pitch, 2.44, plaster)
    else wingWithPassages(back, span, 2.44, 0, pitch, plaster, [blockEPassage])
    const windowWall = bFront.at(0, -depth)
    if (i > 0) {
      bFront.box(0, y + 0.72, -0.05, span, 0.86, 0.27, white)
      bFront.box(0, y + 1.14, 0.12, span, 0.078, 0.11, trim)
      windowsAcross(windowWall, span - 0.65, y + 2.62, 1.56, 2.55)
    } else {
      openEntryGlazing(windowWall, 4.25, 0.43)
      for (const x of [-6.49, -4.1, 4.1, 6.49]) windowBay(windowWall, x, 2.05, 1.67, 1.42)
      // Campus reels show a curved canopy with a blue edge carried on four
      // round columns over the entrance steps, below the stacked galleries.
      for (const x of [-6.4, -2.2, 2.2, 6.4])
        bFront.cylinder(x, pitch / 2, 0.15, 0.46, pitch, 0.46, white)
      bFront.part('round', 0, pitch + 0.2, -2.35, span + 0.4, 0.44, 7.6, white)
      bFront.part('round', 0, pitch + 0.27, -2.35, span + 0.56, 0.14, 7.76, trim)
      entranceSteps(bFront.at(0, 0.17), 16.7, 0.43, 3)
    }
  }
  for (const z of [15, 22, 29.2]) court.box(0, 3.43, z, .3, .07, 1.24, '#fbf3d8')
  roofEdge(bFront, span, deck)
  // Red-paved forecourt edged with a blue-and-white striped kerb and potted palms.
  bFront.box(0, 0.109, 4.2, 30, 0.19, 9.8, '#b8644f')
  for (let i = 0; i < 20; i++) {
    const x = -14.25 + i * 1.5
    if (Math.abs(x) > 1.5) bFront.box(x, 0.27, 9.1, 1.5, 0.22, 0.32, i % 2 ? '#3f74b0' : '#eeeee8')
  }
  for (const x of [-9.5, -4.6, 4.6, 9.5]) {
    bFront.cylinder(x, 0.5, 2.6, 0.62, 0.62, 0.62, '#a8462f')
    bFront.part('crown', x, 1.25, 2.6, 1.1, 1.1, 1.1, '#5e8f4c')
  }
  // The right-hand tower opens at its foot through a steel grille under an E board.
  const foot = court.at(tower.x, tower.z + tower.d / 2 + 0.36)
  foot.box(0, 1.4, 0.02, 3.3, 2.8, 0.06, '#3a4246')
  for (let i = 0; i <= 12; i++) foot.box(-1.6 + i * 0.267, 1.4, 0.08, 0.05, 2.75, 0.04, '#c9cfcc')
  for (const y of [0.3, 1.4, 2.5]) foot.box(0, y, 0.1, 3.3, 0.06, 0.04, '#c9cfcc')
  foot.box(-1.9, 3.35, 0.06, 0.8, 0.85, 0.06, '#1f3a5c')
  foot.box(-2.02, 3.35, 0.1, 0.12, 0.6, 0.02, '#f4f4ef')
  for (const y of [3.07, 3.35, 3.63]) foot.box(-1.84, y, 0.1, y === 3.35 ? 0.28 : 0.36, 0.1, 0.02, '#f4f4ef')
  for (const [x, z, w, d] of blockERoofRooms) roofRoom(court.at(x, z), w, d, deck, { height: 3.34 })
  for (const [x, z, span] of blockEArrays) solarRow(court.at(x, z), span, deck, 5, 2.21, 0.29)
}

export function buildBlockF(b) {
  const { w, d, deck, court: opening } = blockFLayout
  const roomOpening = { ...opening, w: opening.w + 1.12, d: opening.d + 1.12 }
  for (const [index, wing] of courtWings(w - 3.1, d - 3.1, roomOpening).entries()) {
    // The outer galleries wrap around the core. The courtyard is open below.
    const room = b.at(wing.x, wing.z)
    if (index === 3) wingWithPassages(room, wing.w, wing.d, 0, deck, plaster, [blockFPassage])
    else room.box(0, deck / 2, 0, wing.w, deck, wing.d, plaster)
  }
  for (const wing of courtWings(w, d, opening)) roofSlab(b.at(wing.x, wing.z), wing.w, wing.d, deck)
  for (const [index, [wall, span]] of edges(b, w, d).entries()) {
    corridor(wall, span - 0.08, deck, 5, { inset: 1.55, panels: true, passage: index === 0 ? blockFPassage : undefined })
    roofEdge(wall, span, deck, 0.92, '#8ca7ab')
    for (let i = 0; i < Math.floor(span / 0.98); i++) {
      const x = (i + 0.5) * 0.98 - span / 2
      wall.box(x, deck + 0.46, 0.16, 0.49, 0.55, 0.045, '#cdcec4')
    }
  }
  courtFloor(b, opening, deck, blockFPassage, 7.4)
  const foyer = b.at(0.4, d / 2)
  passageFloor(b.at(blockFPassage.x, 0), blockFPassage.width, opening.z + opening.d / 2 - .08, d / 2 + .4, .37)
  foyer.box(0, 0.19, 0.44, 7.75, 0.36, 2.4, slab)
  wingWithPassages(foyer.at(0, -.70), 6.14, .35, .38, 3.5, '#d5d4c9', [{ x: 0, width: 4.8, head: 3.19 }])
  openEntryGlazing(foyer.at(0, -.50), 4.65, .38)
  foyer.box(0, 3.59, 0.26, 6.75, 0.27, 2.18, white)
  entranceSteps(foyer.at(0, 1.5), 7.6, 0.38, 2)
  for (const z of [9, 12.6, 16]) b.box(blockFPassage.x, 3.41, z, .3, .07, 1.24, '#fbf3d8')
  for (const [x, z, w, d] of blockFRoofRooms) roofRoom(b.at(x, z), w, d, deck, { cap: true, height: 2.5 })
  for (const [x, z] of blockFArrays) solarRow(b.at(x, z), 3.82, deck, 3, 2.13, 0.27)
  for (const [x, z] of [[-30.9, -11.5], [-34.15, -11.5], [-33, 11.7]]) waterTank(b.at(x, z), deck)
}

const lavender = '#e1d5df'
const bands = '#c4c5c0'
const verticals = '#a6a8a7'

function piercedParapet(b, w, h) {
  const slots = Math.max(2, Math.round(w / 1.52))
  const pitch = w / slots
  for (let i = 0; i < slots; i++)
    b.box((i + 0.5 - slots / 2) * pitch, h + 0.55, 0, pitch - 0.32, 1.08, 0.25, lavender)
  b.box(0, h + 0.17, 0, w, 0.34, 0.31, bands)
  b.box(0, h + 1.04, 0, w + 0.15, 0.17, 0.39, '#e4ddd9')
}

function lavenderWall(b, width, floors, rise, { arches = true, tower = false, entry = 0 } = {}) {
  const count = Math.max(1, Math.round(width / (tower ? 4.45 : 2.85)))
  const gap = width / count
  for (let i = 0; i < floors; i++) {
    const y = 0.31 + (i + 0.54) * rise
    for (let j = 0; j < count; j++) {
      const x = (j + 0.5 - count / 2) * gap
      if (entry && i === 0 && Math.abs(x) < (entry + gap) / 2) continue
      const w = gap * (tower ? 0.76 : 0.63), h = rise * (tower ? 0.46 : 0.56)
      const glass = j % 4 ? '#6b7781' : '#7d8385'
      windowBay(b, x, y, w, h, 3, glass, '#d9d6d5')
      if (arches) {
        b.part('segmentOpening', x, y, 0.201, w + 0.39, h + 0.23, 0.21, bands)
        b.box(x, y - h / 2 - 0.12, 0.27, w + 0.38, 0.11, 0.39, '#e4dddd')
      }
    }
    b.box(0, 0.34 + (i + 1) * rise, 0.18, width + 0.16, 0.16, 0.46, bands)
  }
  for (let i = 0; i <= count; i++) {
    const x = (i / count - 0.5) * width
    const bottom = Math.abs(x) < entry / 2 ? rise : 0
    b.box(x, (floors * rise + bottom) / 2, 0.17, tower ? 0.48 : 0.32, floors * rise - bottom, 0.44, verticals)
  }
}

export function buildBlockN(b) {
  const { w, d, deck, floor, levels, tower, rooms, vestibule } = blockNLayout
  const front = -d / 2
  b.box(0, 0.15, 0, w + 0.54, 0.29, d + 0.44, '#bfb2b9')
  b.box(0, deck / 2, vestibule.depth / 2, w, deck, d - .35 - vestibule.depth, lavender)
  wingWithPassages(b.at(0, front + .175 + vestibule.depth / 2), w, vestibule.depth, .295, deck, lavender,
    [{ x: 0, width: vestibule.w, head: vestibule.head }])
  passageFloor(b, vestibule.w, front - .28, front + vestibule.depth + .175, .45, '#ded9da')
  roofSlab(b, w + 0.2, d + 0.2, deck)
  const towerRear = tower.z - tower.d / 2
  for (const [i, [face, span]] of edges(b, w, d).entries()) {
    if (i === 0) {
      lavenderWall(face, 2 * tower.x - tower.w - 0.12, levels, floor)
    } else if (i === 2) {
      lavenderWall(face, span - 0.16, levels, floor, { entry: vestibule.w })
    } else {
      const side = i === 1 ? 1 : -1
      const facade = b.at(side * w / 2, (towerRear - d / 2) / 2, side * Math.PI / 2)
      lavenderWall(facade, towerRear + d / 2 - 0.08, levels, floor)
    }
    piercedParapet(face, span, deck)
  }
  for (const side of [-1, 1]) {
    const root = b.at(side * tower.x, tower.z)
    root.box(0, tower.h / 2, 0, tower.w, tower.h, tower.d, '#dcced8')
    roofSlab(root, tower.w, tower.d, tower.h)
    for (const [face, span] of edges(root, tower.w, tower.d)) {
      lavenderWall(face, span - 0.2, levels + 1, floor, { arches: false, tower: true })
      piercedParapet(face, span, tower.h)
    }
    for (const dx of [-tower.w / 2, tower.w / 2])
      root.box(dx, tower.h * 0.5, tower.d / 2 - 0.52, 0.53, tower.h, 1.25, verticals)
  }
  for (const [x, z, w, d] of rooms) {
    roofRoom(b.at(x, z), w, d, deck, { height: 3.17, walls: '#e3d4df' })
    piercedParapet(b.at(x, z + d / 2 + 0.06), w + 0.18, deck + 3.17)
  }
  const porch = b.at(0, front, Math.PI)
  wingWithPassages(porch.at(0, .06), 7, .24, .45, 3.55, lavender, [{ x: 0, width: 5.3, head: 3.2 }])
  openEntryGlazing(porch.at(0, 0.25), 5.22, 0.45)
  porch.box(0, 0.22, 0.74, 8.3, 0.42, 1.6, slab)
  porch.box(0, 3.96, 0.79, 8.35, 0.31, 2.22, '#d6c9d3')
  for (const x of [-3.65, 3.65]) porch.box(x, 2.14, 1.57, 0.37, 3.48, 0.38, verticals)
  entranceSteps(porch.at(0, 1.54), 8.2, 0.42, 2)
  for (const z of [front + 2, front + 5.3]) b.box(0, 3.49, z, .32, .084, 1.35, '#fff4df')
}
