import {
  blockDArrays, blockDArraySize, blockDDeck, blockDFront, blockDPlanting, blockDPlaza,
  blockDPortico, blockDPorticoRoof, blockDStairLevels, blockDTanks, blockDTower, blockDWings, blockDYaw,
} from './block-d-layout.js'
import { solarRow } from './roof-details.js'
import { openEntryGlazing, passageFloor, roofEdge, roofSlab, windowBay, wingWithPassages } from './block-details.js'
import { stairTower } from './stair-tower.js'

const white = '#f0eee6'
const plaster = '#e6e1d4'
const trim = '#5997b8'
const sash = '#7caaba'
const slab = '#b8b6aa'
const base = 0.23
const floorRise = 4.15
const portalWidth = 4.2

function gallery(b, span, open = true) {
  const n = Math.round(span / 4.1)
  const bay = span / n
  const inset = 1.2
  const back = b.at(0, -inset)
  for (let i = 0; i < 4; i++) {
    const y = base + i * floorRise
    const glass = open ? '#48666a' : '#476672'
    for (let j = 0; j < n; j++)
      windowBay(back, (j + 0.5 - n / 2) * bay, y + 2.33, bay - 0.9, 1.55, 3, glass)
    b.box(0, y + 0.025, -inset / 2, span, 0.25, inset + 0.14, slab)
    b.box(0, y + 0.48, -0.04, span, 0.74, 0.31, plaster)
    if (open) {
      for (let j = 0; j <= n; j++)
        b.box((j / n - 0.5) * (span - 0.54), y + floorRise / 2, -0.01, 0.36, floorRise, 0.44, white)
    }
  }
}

function wings(court) {
  court.box(0, .065, -.97, 18.6, .17, 19.25, '#c5beb0')
  for (const [i, wing] of blockDWings.entries()) {
    const { x, z, w, d } = wing
    const b = court.at(x, z)
    if (i < 2) {
      // Recess both the side elevation and the open court behind the piers.
      b.box(0, blockDDeck / 2, 0, w - 2.38, blockDDeck, d, plaster)
      for (const side of [-1, 1]) {
        gallery(b.at(side * w / 2, 0, side * Math.PI / 2), d)
      }
    } else if (i === 2) {
      b.box(0, blockDDeck / 2, 0, w, blockDDeck, d - 2.38, plaster)
      gallery(b.at(0, d / 2), w)
      gallery(b.at(0, -d / 2, Math.PI), w, false)
    } else if (i === 3) {
      wingWithPassages(b, w, d, 0, blockDDeck, plaster, [{ x: 0, width: portalWidth, head: 3.46 }])
    } else {
      b.box(0, blockDDeck / 2, 0, w, blockDDeck, d, plaster)
    }
    roofSlab(b, w, d, blockDDeck)
  }

  // The roof has one open court. The glass on each inward wall is recessed.
  for (const side of [-1, 1]) {
    roofEdge(court.at(side * 20.85, -0.18, side * Math.PI / 2), 53.7, blockDDeck)
    roofEdge(court.at(side * 9.4, -0.79, -side * Math.PI / 2), 19.28, blockDDeck)
    const flank = court.at(side * 17.65, blockDFront + 0.11)
    roofEdge(flank, 6.8, blockDDeck)
    for (let i = 0; i < 4; i++) {
      const y = 2.0 + floorRise * i
      windowBay(flank, 0, y, 2.08, 1.61)
      flank.cylinder(0, y + 1.37, 0.105, 0.24, 0.10, 0.24, '#69605a', 0, Math.PI / 2)
    }
  }
  roofEdge(court.at(0, -26.84, Math.PI), 41.83, blockDDeck)
  roofEdge(court.at(0, -10.58), 18.6, blockDDeck)
  roofEdge(court.at(0, 8.68, Math.PI), 18.6, blockDDeck)
  const rearOfPorch = court.at(0, 8.65, Math.PI)
  for (let f = 0; f < 4; f++) {
    for (const px of (f ? [-6.35, -2.1, 2.1, 6.35] : [-6.35, 6.35]))
      windowBay(rearOfPorch, px, 2.30 + f * floorRise, 3.89, 1.66, 3, '#446c70')
  }
}

function portico(court) {
  const { w, margin, deck } = blockDPortico
  const face = court.at(0, blockDFront)
  const back = face.at(0, -margin)
  const landing = 0.83

  for (const side of [-1, 1])
    back.box(side * (w + 4.2) / 4, (deck + landing) / 2, -0.85, (w - 4.2) / 2, deck - landing, 1.7, plaster)
  back.box(0, (deck + 4.2) / 2, -0.85, 4.2, deck - 4.2, 1.7, plaster)
  back.box(0, 3.81, 0.11, 4.25, 0.73, 0.12, '#445d66')
  for (const x of [-1.48, 0, 1.48]) back.box(x, 3.81, 0.194, 0.065, 0.78, 0.085, sash)
  openEntryGlazing(back.at(0, .08), 4.04, landing, 2.64)
  back.box(-2.09, 2.44, 0.062, 0.15, 3.34, 0.16, sash)
  back.box(2.09, 2.44, 0.062, 0.15, 3.34, 0.16, sash)
  for (const x of [-6.45, -4.13, 4.18, 6.45]) windowBay(back, x, 2.46, 1.93, 1.79)
  for (const x of [-6.06, -3.05, 3.1, 6.11]) windowBay(back, x, 5.7, 1.79, 0.55)

  face.box(0, landing / 2, -2.12, w, landing, 4.5, '#a7a49a')
  // Continue the portico landing into the courtyard, stepping down at its far end.
  passageFloor(court, portalWidth, 11.15, blockDFront - 4.25, landing)
  passageFloor(court, portalWidth, 10.3, 11.15, .65)
  passageFloor(court, portalWidth, 9.45, 10.3, .47)
  passageFloor(court, portalWidth, 8.50, 9.45, .29)
  for (const z of [14.0, 17.5]) court.box(0, 3.37, z, .28, .07, 1.12, '#fbf3d9')
  for (let i = 0; i < 4; i++) {
    const top = landing - i * 0.15
    face.box(0, top / 2, 0.22 + i * 0.49, w + i * 0.10, top, 0.52, '#b0ada2')
  }
  for (const x of [-7.23, -2.87, 3.24]) {
    face.cylinder(x, (deck + landing) / 2, -0.73, 0.47, deck - landing, 0.47, white)
    face.cylinder(x, landing + 0.105, -0.73, 0.57, 0.21, 0.57, '#d6d3c6')
  }

  // Two stepped-back balcony fronts with individual blue-framed bays.
  for (const [i, y] of [deck, 11.64].entries()) {
    const depth = i ? 1.75 : 2.7
    const setback = i ? 0.88 : 0
    const b = face.at(0, -setback)
    b.box(0, y + 0.16, -depth / 2, w, 0.43, depth + 0.23, slab)
    b.box(0, y + 0.55, 0.03, w, 1.28, 0.36, white)
    b.box(0, y + 1.2, 0.232, w, 0.075, 0.062, trim)
    b.box(0, (y + (i ? blockDDeck : 11.64)) / 2, -depth - 0.64,
      w, (i ? blockDDeck : 11.64) - y, 1.28, plaster)
    const wall = b.at(0, -depth)
    for (const x of [-6.62, -4.36, -2.1, 0.2, 2.39, 4.64, 6.87]) {
      windowBay(wall, x, y + 2.48, 1.87, 1.39)
      if (i) windowBay(wall, x, y + 3.58, 1.87, 0.46, 2)
    }
  }
  roofSlab(court.at(blockDPorticoRoof.x, blockDPorticoRoof.z), blockDPorticoRoof.w, blockDPorticoRoof.d, blockDDeck)
  roofEdge(face, w, blockDDeck, 0.59)
}

function roofServices(court) {
  for (const [x, z] of blockDArrays)
    solarRow(court.at(x, z), blockDArraySize.w, blockDDeck, 3, blockDArraySize.d, 0.24)
  for (const [x, z] of blockDTanks) {
    const b = court.at(x, z)
    b.box(0, blockDDeck + 0.12, 0, 1.96, 0.24, 1.96, '#a7a79c')
    b.cylinder(0, blockDDeck + 0.92, 0, 1.55, 1.36, 1.55, '#313b48')
    for (let i = 0; i < 5; i++)
      b.cylinder(0, blockDDeck + 0.38 + i * 0.29, 0, 1.59, 0.055, 1.59, '#47505a')
    b.cylinder(0, blockDDeck + 1.65, 0, 1.48, 0.12, 1.48, '#3f4e54')
    b.cylinder(0.17, blockDDeck + 1.75, 0, 0.36, 0.12, 0.36, '#3c454c')
  }
  // The rear roof has low service rooms on either side of the court.
  for (const [x, z, w, d] of [[-15.5, -23.33, 8.9, 6.2], [15.8, -23.1, 8.4, 6.1]]) {
    const b = court.at(x, z)
    b.box(0, blockDDeck + 1.24, 0, w, 2.48, d, plaster)
    b.box(-w * 0.23, blockDDeck + 1.2, d / 2 + 0.03, 1.41, 2.04, 0.14, '#60706f')
    roofSlab(b, w + 0.23, d + 0.23, blockDDeck + 2.59)
    roofEdge(b.at(0, d / 2), w, blockDDeck + 2.59, 0.35)
  }
}

function forecourt(court) {
  const {x, z, w, d} = blockDPlaza
  const b = court.at(x, z)
  b.box(0, 0.1, 0, w, 0.22, d, '#b98679')
  for (let i = 0; i < 8; i++)
    b.box((i + 0.5 - 4) * w / 8, 0.211, 0, 0.05, 0.017, d, '#c39586')
  for (const { x, z, w, d } of blockDPlanting) {
    const bed = court.at(x, z)
    bed.box(0, 0.18, 0, w, 0.28, d, '#879160')
    for (let i = -4; i <= 4; i++) {
      bed.box(i * 0.55, 0.28, d / 2, 0.55, 0.24, 0.25, i % 2 ? trim : white)
      bed.part('bush', i * 0.55, 0.77, d / 2 - 0.94, 0.99, 0.92, 0.99, '#627d47')
    }
    for (let i = -1; i <= 1; i++)
      bed.part('bush', i * 1.37, 1.28, -0.25, 1.92, 1.92, 2.23, '#557149', 0.4 + i)
  }
}

export function buildBlockD(root) {
  const court = root.at(0, 0, blockDYaw)
  forecourt(court)
  wings(court)
  for (const side of [-1, 1]) stairTower(court, side * blockDTower.x, blockDTower, blockDStairLevels)
  portico(court)
  roofServices(court)
}
