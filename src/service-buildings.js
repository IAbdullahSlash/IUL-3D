import { openEntryGlazing, windowBay } from './block-details.js'

// Service buildings on the north strip of the academic core, in building-local
// metres. OpenStreetMap way 1095686055 tags this footprint as a laundry
// (shop=laundry); Esri World Imagery shows a multi-ridge corrugated roof whose
// ridges run along the building's long axis. Wall details are interpreted.

export const laundryLayout = {
  center: [52, -72.8], yaw: -0.451, size: [22.7, 38.5, 7.6],
  eaves: 4.6, ridges: 5,
}

const blockwork = '#dcd8cc'
const sheet = ['#a7b9c5', '#b7c6cf']
const steel = '#6f7a7c'

export function buildLaundry(b, layout = laundryLayout) {
  const [w, d, h] = layout.size
  const { eaves, ridges } = layout
  b.box(0, 0.15, 0, w + 1.2, 0.3, d + 1.2, '#bdb9ad')
  b.box(0, eaves / 2 + 0.3, 0, w, eaves, d, blockwork)
  // Plinth band, high louvred clerestory and sill line on the long walls.
  b.box(0, 0.75, 0, w + 0.06, 0.9, d + 0.06, '#c4bfb2')
  for (const side of [-1, 1]) {
    const bays = Math.round(d / 3.2)
    for (let i = 0; i < bays; i++) {
      const z = -d / 2 + (i + 0.5) * d / bays
      b.box(side * (w / 2 + 0.04), eaves - 0.55, z, 0.1, 0.9, d / bays * 0.7, '#5f7279')
      for (let s = 0; s < 4; s++) b.box(side * (w / 2 + 0.1), eaves - 0.9 + s * 0.24, z, 0.06, 0.05, d / bays * 0.7, '#c9ccc5')
      if (i % 3 === 1) b.box(side * (w / 2 + 0.04), 1.65, z, 0.1, 2.7, d / bays * 0.82, '#8a9497')
    }
  }
  // Roller shutters and a canopy on the drive-facing end.
  const front = d / 2 + 0.06
  for (const x of [-w * 0.27, w * 0.27]) {
    b.box(x, 1.9, front, 4.2, 3.2, 0.1, '#9aa3a3')
    for (let s = 0; s < 12; s++) b.box(x, 0.45 + s * 0.26, front + 0.06, 4.2, 0.04, 0.04, '#7f898a')
  }
  b.box(0, 3.75, front + 1.2, w * 0.9, 0.16, 2.4, sheet[0], 0, -0.08)
  for (const x of [-w * 0.42, w * 0.42]) b.box(x, 1.85, front + 2.2, 0.16, 3.7, 0.16, steel)
  // Corrugated sheet roof: parallel gable ridges with valley gutters.
  const span = w / ridges, rise = (h - eaves) * 0.8, pitch = Math.atan2(rise, span / 2)
  const slope = Math.hypot(rise, span / 2)
  for (let i = 0; i < ridges; i++) {
    const cx = -w / 2 + (i + 0.5) * span
    for (const side of [-1, 1]) {
      b.box(cx + side * span / 4, eaves + 0.3 + rise / 2, 0, slope + 0.08, 0.1, d + 0.7, sheet[(i + (side > 0)) % 2], 0, 0, -side * pitch)
    }
    b.box(cx, eaves + 0.3 + rise + 0.05, 0, 0.3, 0.1, d + 0.7, '#8fa2ad')
    for (const z of [-d * 0.3, 0, d * 0.3]) {
      b.cylinder(cx, eaves + 0.3 + rise + 0.3, z, 0.5, 0.5, 0.5, '#bcc4c6')
      b.part('dome', cx, eaves + 0.3 + rise + 0.55, z, 0.62, 0.4, 0.62, '#aab3b5')
    }
    if (i > 0) b.box(cx - span / 2, eaves + 0.32, 0, 0.32, 0.18, d + 0.7, steel)
    // Gable infill at both ends.
    for (const end of [-1, 1]) b.box(cx, eaves + 0.3 + rise * 0.35, end * (d / 2), span * 0.62, rise * 0.7, 0.14, blockwork)
  }
}

export const gymLayout = { entryX: 2.1, entryW: 3.2, floor: .24, wall: 3.48, eave: 4.75, ridge: 1.37 }

function treadmill(b) {
  const black = '#2e3337', metal = '#545b60'
  b.box(0, .31, 0, .91, .14, 2.0, black)
  b.box(0, .393, 0, .66, .026, 1.76, '#444a4c')
  for (const side of [-1, 1]) {
    b.box(side * .35, .41, .19, .095, .046, 1.45, '#b3944c')
    b.box(side * .39, .89, -.65, .089, 1.11, .12, metal, 0, -.16)
    b.box(side * .4, 1.16, -.45, .11, .086, .54, black)
  }
  b.box(0, 1.36, -.8, .82, .31, .17, black, 0, -.54)
  b.box(0, 1.375, -.691, .46, .115, .025, '#597779', 0, -.54)
}

function spinBike(b) {
  const metal = '#555c61', black = '#292e31'
  for (const z of [-.57, .57]) b.box(0, .32, z, .65, .12, .12, black)
  b.box(0, .65, 0, .13, .7, .83, metal, 0, -.19)
  b.cylinder(0, .61, -.42, .61, .13, .61, black, 0, 0, Math.PI / 2)
  b.cylinder(.072, .61, -.42, .42, .035, .42, '#994a43', 0, 0, Math.PI / 2)
  b.box(0, .86, .35, .095, .69, .1, metal, 0, .18)
  b.box(0, 1.19, .35, .31, .09, .34, black)
  b.box(0, 1.08, -.56, .1, .75, .1, metal, 0, -.14)
  b.box(0, 1.45, -.59, .58, .086, .094, black)
}

// The university's GPS-tagged gym photographs show the drive-facing glazed
// doors, blue metal cladding, training machines, mirrors and trophy cubbies.
export function buildGym(b, { w, d }) {
  const { entryX, entryW, floor, wall, eave, ridge } = gymLayout
  const blue = '#3378aa', white = '#eeeee7', front = b.at(0, d / 2)
  b.box(0, floor / 2, 0, w + .6, floor, d + .6, '#b7b6ad')
  for (let x = 0; x < 24; x++) for (let z = 0; z < 12; z++) {
    const tileW = (w - .46) / 24, tileD = (d - .46) / 12
    b.box((x - 11.5) * tileW, floor + .008, (z - 5.5) * tileD, tileW - .017, .018, tileD - .017,
      (x + z) % 2 ? '#526a7e' : '#6b7072')
  }
  for (const side of [-1, 1]) b.box(side * (w / 2 - .13), (floor + wall) / 2, 0, .26, wall - floor, d, white)
  b.box(0, (floor + wall) / 2, -d / 2 + .13, w, wall - floor, .26, white)
  const left = entryX - entryW / 2, right = entryX + entryW / 2
  for (const [a, z] of [[-w / 2, left], [right, w / 2]]) {
    const span = z - a, center = (a + z) / 2
    front.box(center, .62, -.13, span, .76, .26, white)
    front.box(center, 3.22, -.13, span, .52, .26, white)
    const n = Math.round(span / 3.1), bay = span / n
    for (let i = 0; i <= n; i++) front.box(a + i * bay, 1.99, -.13, .28, 1.99, .26, white)
    for (let i = 0; i < n; i++) windowBay(front, a + (i + .5) * bay, 1.98, bay - .44, 1.84, 3, '#839d9e', '#9baeb0')
    front.box(center, 3.07, .09, span, .1, .2, blue)
  }
  const door = front.at(entryX, 0)
  openEntryGlazing(door, entryW, floor, 2.68)
  door.box(0, 3.48, .044, entryW + .49, 1.02, .13, white)
  door.box(0, 3.96, .13, entryW + .56, .10, .16, blue)
  for (const x of [-1.81, 1.81]) door.box(x, 3.47, .12, .10, 1.02, .16, blue)
  door.box(0, .125, .6, entryW + .26, .22, 1.4, '#3b7b66')
  b.box(0, wall + .13, 0, w, .26, d, '#b6bbb9')
  for (const side of [-1, 1]) {
    b.box(0, (eave + wall) / 2, side * d / 2, w, eave - wall, .2, white)
    for (let i = 0; i < 13; i += 2) b.box((i - 6) * w / 13, (eave + wall) / 2, side * (d / 2 + .12), w / 13, eave - wall, .08, blue)
    const half = d / 2 + .27
    b.box(0, eave + ridge / 2, side * half / 2, w + .6, .14, Math.hypot(half, ridge), '#62788a', 0, side * Math.atan2(ridge, half))
    for (let i = 0; i < 9; i++) {
      const z = (i - 4) * d / 9, top = eave + ridge * (1 - Math.abs(z) / (d / 2))
      b.box(side * w / 2, (wall + top) / 2, z, .18, top - wall, d / 9 + .02, i % 2 ? white : blue)
    }
  }
  // Reflected-looking wall panels, pale cubbies and rows of cardio equipment.
  for (const x of [-8.7, -5.2, -1.7, 1.8, 5.3, 8.8]) {
    b.box(x, 1.91, -d / 2 + .31, 3.4, 2.34, .07, '#779495')
    b.box(x - .9, 2.38, -d / 2 + .35, .043, 1.16, .012, '#bdcaca', 0, 0, -.23)
    for (const edge of [-1, 1]) b.box(x + edge * 1.68, 1.91, -d / 2 + .37, .049, 2.35, .035, '#b9bdbc')
  }
  const ribbon = ['#4c8585', '#b3a35a', '#547e96', '#aa635a', '#80975a']
  for (let i = 0; i < 32; i++) b.box((i - 15.5) * (w - .41) / 32, 3.23, -d / 2 + .32,
    (w - .41) / 32, .32, .09, ribbon[i % ribbon.length])
  const shelves = b.at(-7.7, -d / 2 + .59)
  shelves.box(0, 1.32, -.25, 4.1, 2.0, .085, '#646f70')
  for (let i = 0; i < 6; i++) shelves.box((i - 2.5) * .79, 1.32, 0, .07, 2.0, .56, white)
  for (let j = 0; j < 4; j++) shelves.box(0, .33 + j * .66, 0, 4.16, .06, .56, white)
  for (const x of [-1.42, -.79, .69, 1.46]) {
    shelves.box(x, 2.38, 0, .2, .09, .2, '#695449')
    shelves.cylinder(x, 2.58, 0, .11, .33, .11, '#c2a74f')
  }
  for (const x of [-9, -7.6, -6.2, -4.8]) treadmill(b.at(x, -1.25))
  for (const x of [5.05, 6.51, 7.97, 9.43]) spinBike(b.at(x, -.65))
  for (const x of [-7.1, 0, 7.1]) for (const z of [-2.8, 2.55]) b.box(x, wall - .044, z, 1.12, .081, .78, '#fff7dc')
}
