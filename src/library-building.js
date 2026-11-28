import { edges, entranceSteps, entryGlazing, roofEdge, roofSlab } from './block-details.js'
import { libraryArrays, libraryLayout, libraryVaults } from './library-layout.js'
import { solarRow } from './roof-details.js'

const white = '#f3f1e9'
const claret = '#8b4e55'
const stone = '#e2ddd4'

function rail(b, width, y) {
  for (const h of [0.34, 0.68, 1.02])
    b.box(0, y + h, 0, width, 0.065, 0.075, '#aeb9b9')
  const posts = Math.max(1, Math.ceil(width / 2.5))
  for (let i = 0; i <= posts; i++)
    b.box((i / posts - 0.5) * width, y + 0.53, 0, 0.075, 1.06, 0.075, '#9faeaf')
}

function bar(b, a, c, width, color) {
  const dx = c[0] - a[0],
    dy = c[1] - a[1],
    dz = c[2] - a[2]
  b.box(
    (a[0] + c[0]) / 2,
    (a[1] + c[1]) / 2,
    (a[2] + c[2]) / 2,
    width,
    width,
    Math.hypot(dx, dy, dz),
    color,
    Math.atan2(dx, dz),
    -Math.atan2(dy, Math.hypot(dx, dz)),
  )
}

// The Central Library walkthrough shows an open multi-storey reading court,
// white floor edges, polished horizontal railings and a returning stair.
function atrium(b, w, d, h) {
  const lightW = w * 0.5,
    lightD = d * 0.5
  const sideW = (w - lightW) / 2,
    endD = (d - lightD) / 2
  b.box(0, 0.14, 0, w, 0.28, d, '#d8d5c9')
  for (const sign of [-1, 1]) {
    const wing = b.at((sign * (w - sideW)) / 2, 0)
    wing.box(0, h / 2, 0, sideW, h, d, white)
    roofSlab(wing, sideW, d, h)
    const end = b.at(0, (sign * (d - endD)) / 2)
    end.box(0, h / 2, 0, lightW, h, endD, white)
    roofSlab(end, lightW, endD, h)
  }
  const floors = 5,
    rise = h / floors
  for (let level = 0; level < floors; level++) {
    const y = level * rise
    for (const sign of [-1, 1]) {
      const gallery = b.at(0, sign * (lightD / 2 - 1.12))
      gallery.box(0, y + 0.24, 0, lightW, 0.46, 2.24, white)
      const side = b.at(sign * (lightW / 2 - 1.12), 0, Math.PI / 2)
      side.box(0, y + 0.24, 0, lightD - 4.48, 0.46, 2.24, white)
      if (level) {
        rail(gallery.at(0, -sign * 1.09), lightW - 4.5, y + 0.46)
        rail(side.at(0, -sign * 1.09), lightD - 4.5, y + 0.46)
        for (const dx of [-0.34, 0.09, 0.31]) {
          const x = lightW * dx
          gallery.cylinder(x, y + 0.64, -sign * 0.64, 0.48, 0.38, 0.48, '#a3745b')
          gallery.part('bush', x, y + 1.22, -sign * 0.64, 0.69, 0.91, 0.65, '#547a51')
        }
        for (const dx of [-0.35, 0, 0.35])
          gallery.box(lightW * dx, y - 0.029, 0.12, 2.1, 0.08, 0.13, '#fff5d7')
      }
      // Open reading bays are recessed in the interior side of the wings.
      for (const x of [-0.34, 0, 0.34]) {
        gallery.box(
          lightW * x,
          y + rise * 0.5,
          sign * 1.06,
          lightW * 0.225,
          rise * 0.66,
          0.16,
          '#99a5a0',
        )
        gallery.box(
          lightW * x,
          y + rise * 0.49,
          sign * 1.16,
          0.22,
          rise * 0.71,
          0.18,
          white,
        )
      }
    }
    if (level + 1 < floors) {
      const stair = b.at(-lightW / 2 + 4.2, -1.5)
      const run = 6.2
      for (let j = 0; j < 13; j++) {
        const t = j / 13
        stair.box(
          -1,
          y + 0.28 + rise * t * 0.5,
          -run / 2 + run * t,
          1.82,
          0.22,
          run / 13 + 0.035,
          '#cbc9c0',
        )
        stair.box(
          1,
          y + 0.28 + rise * (0.5 + t * 0.5),
          run / 2 - run * t,
          1.82,
          0.22,
          run / 13 + 0.035,
          '#cbc9c0',
        )
      }
      stair.box(0, y + rise / 2 + 0.18, run / 2 + 0.66, 3.9, 0.28, 1.5, white)
      bar(
        stair,
        [-1.86, y + 1.22, -run / 2],
        [-1.86, y + 1.22 + rise / 2, run / 2],
        0.095,
        '#9aabaa',
      )
      bar(
        stair,
        [1.86, y + 1.22 + rise / 2, run / 2],
        [1.86, y + 1.22 + rise, -run / 2],
        0.095,
        '#9aabaa',
      )
    }
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      b.box(
        x * (lightW / 2 - 1.54),
        h / 2,
        z * (lightD / 2 - 1.52),
        0.65,
        h,
        0.67,
        white,
      )

  // Reading tables and book stacks follow the ground-floor footage. Their
  // arrangement is interpreted from the short walk-through.
  const reading = b.at(3.8, 0)
  for (const z of [-4, -1.1, 1.8, 4.7]) {
    reading.box(0, 0.95, z, 3.3, 0.12, 1.12, '#884d43')
    for (const x of [-1.32, 1.32])
      reading.box(x, 0.62, z, 0.12, 0.63, 1.01, '#6f645c')
    for (const x of [-0.84, 0.84])
      for (const side of [-1, 1]) {
        reading.box(x, 0.73, z + side * 0.85, 0.43, 0.11, 0.41, '#53635e')
        reading.box(x, 0.98, z + side * 1.05, 0.43, 0.4, 0.08, '#53635e')
        reading.box(x, 0.49, z + side * 0.85, 0.33, 0.4, 0.29, '#7a8077')
      }
  }
  for (const x of [-4, -1.5, 1]) {
    const stack = b.at(x, -7.55)
    for (const end of [-1, 1])
      stack.box(0, 1.4, end * 1.47, 0.64, 2.25, 0.1, '#596963')
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 0.44 + shelf * 0.54
      stack.box(0, y, 0, 0.63, 0.075, 3, '#a0a197')
      for (let volume = 0; volume < 13; volume++) {
        const color = ['#8e5a53', '#ba9b67', '#59665e', '#748896'][volume % 4]
        stack.box(
          0,
          y + 0.2,
          -1.33 + volume * 0.218,
          0.48,
          0.29 + (volume % 3) * 0.045,
          0.17,
          color,
        )
      }
    }
  }
  const clockZ = -lightD / 2 + 1.85
  b.cylinder(0, rise * 0.87, clockZ, 0.89, 0.12, 0.89, '#9d8372', 0, Math.PI / 2)
  b.cylinder(0, rise * 0.87, clockZ + 0.068, 0.72, 0.08, 0.72, '#f5f1df', 0, Math.PI / 2)
  b.box(0.035, rise * 0.87 + 0.12, clockZ + 0.112, 0.023, 0.24, 0.02, '#555d54', 0, 0, -0.33)
}

function auditoriumPortal(b) {
  // The University-branded campus film and frontal photograph show this
  // star-shaped surround under a red lattice canopy above a split staircase.
  const red = '#9b4b43',
    pave = '#765b51'
  b.box(0, 2.7, -0.38, 14.7, 5.4, 0.62, '#ede9db')
  b.box(0, 2.55, -0.02, 5.4, 3.64, 0.24, '#3e4b49')
  b.box(0, 2.35, 0.15, 0.16, 3.05, 0.12, '#a0a397')
  for (const side of [-1, 1]) {
    b.box(side * 5.2, 2.47, -0.02, 3.2, 3.75, 0.19, '#65736a')
    for (let j = 0; j < 7; j++)
      b.box(
        side * 5.2 - 1.38 + j * 0.46,
        2.42,
        0.12,
        0.058,
        3.54,
        0.07,
        '#c5c8b9',
      )
  }
  const outline = [
    [-2.85, 0.8],
    [-2.85, 2.11],
    [-4.1, 3.15],
    [-2.84, 4.23],
    [-2.84, 5.55],
    [-1.0, 5.55],
    [0, 6.78],
    [1.0, 5.55],
    [2.84, 5.55],
    [2.84, 4.23],
    [4.1, 3.15],
    [2.85, 2.11],
    [2.85, 0.8],
  ]
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1],
      c = outline[i]
    const midX = (a[0] + c[0]) / 2,
      midY = (a[1] + c[1]) / 2
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]),
      roll = Math.atan2(c[1] - a[1], c[0] - a[0])
    b.box(midX, midY, 0.62, length + 0.1, 0.34, 1.14, '#e4d9c9', 0, 0, roll)
    b.box(midX, midY, 1.2, length + 0.1, 0.23, 0.12, red, 0, 0, roll)
  }
  b.box(0, 4.25, 0.48, 5.58, 1.08, 0.44, red)
  // Each roof bay follows a shallow arch in profile.
  const shadeY = (x) => 7.03 + 1.65 * (1 - (x / 8.1) ** 2)
  for (let i = 0; i < 12; i++) {
    const ax = -8.1 + i * 1.35,
      cx = ax + 1.35,
      ay = shadeY(ax),
      cy = shadeY(cx)
    const slope = Math.atan2(cy - ay, cx - ax),
      len = Math.hypot(cx - ax, cy - ay)
    b.part(
      'canopyGlass',
      (ax + cx) / 2,
      (ay + cy) / 2,
      1.97,
      len,
      0.08,
      3.9,
      '#bdad88',
      0,
      0,
      slope,
    )
    for (const z of [0, 1.95, 3.9])
      bar(b, [ax, ay + 0.04, z], [cx, cy + 0.04, z], 0.1, red)
    bar(b, [ax, ay + 0.04, 0], [cx, cy + 0.04, 3.9], 0.095, red)
    bar(b, [ax, ay + 0.04, 3.9], [cx, cy + 0.04, 0], 0.095, red)
  }
  for (let i = 0; i < 8; i++) {
    const h = (8 - i) * 0.17
    b.box(0, h * 0.5, 1.2 + i * 0.4, 14.9, h, 0.43, pave)
    b.box(0, h + 0.012, 1.38 + i * 0.4, 14.9, 0.035, 0.09, '#d0c4ad')
  }
  for (const s of [-1, 1]) {
    bar(b, [s * 7.05, 2.35, 1.0], [s * 7.05, 1.1, 4.4], 0.095, '#bfcac6')
    for (const z of [1.15, 2.5, 4.0])
      b.cylinder(
        s * 7.05,
        (2.1 - z * 0.29) / 2,
        z,
        0.1,
        2.1 - z * 0.29,
        0.1,
        '#bfcac6',
      )
    for (let j = 0; j < 7; j++) {
      const x = s * (6.3 - j * 0.045), z = 1.2 + j * 0.4
      const bottom = (8 - j) * 0.17
      b.cylinder(x, bottom + 0.21, z, 0.42, 0.42, 0.42, '#a77652')
      b.part('bush', x, bottom + 0.69, z, 0.65, 0.88, 0.64, '#718560')
    }
  }
}

function recessedBand(b, width, y, height, gap) {
  const count = Math.max(2, Math.round(width / gap))
  const pitch = width / count
  b.box(0, y, -0.69, width, height, 0.12, '#6d6d67')
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * pitch
    const color = ['#777971', '#9c9a8e', '#7c8181', '#676e72'][i % 4]
    b.box(x, y, -0.616, pitch - 0.18, height - 0.085, 0.054, color)
    b.box(x, y - height * 0.26, -0.58, pitch - 0.14, 0.042, 0.051, '#c0b5a7')
    b.box(x + pitch * 0.14, y, -0.58, 0.046, height, 0.063, '#c7bdb2')
    b.box(x - pitch / 2 + 0.034, y, -0.29, 0.12, height + 0.045, 0.69, white)
    if (i % 3 !== 1)
      b.box(x - pitch / 2 + 0.114, y, -0.26, 0.047, height, 0.62, '#8d646b')
  }
  b.box(0, y - height / 2 - 0.08, -0.22, width + 0.08, 0.16, 1.05, '#cbc5ba')
}

function libraryElevation(b, span, h, options = {}) {
  const {
    bays = [[0, span - 2.4]], base = 0, opening = h * 0.081,
    rows = Array.from({ length: 5 }, (_, i) => h * (0.166 + i * 0.181)),
  } = options
  let bottom = base
  for (const y of rows) {
    const sill = y - opening / 2
    b.box(0, (bottom + sill) / 2, -0.34, span + 0.10, sill - bottom, 0.83, white)
    let left = -span / 2
    for (const [cx, width] of bays) {
      const faceX = cx - width / 2
      b.box((left + faceX) / 2, y, -0.34, faceX - left, opening + 0.052, 0.83, white)
      recessedBand(b.at(cx, 0), width, y, opening, 1.03)
      left = cx + width / 2
    }
    b.box((left + span / 2) / 2, y, -0.34, span / 2 - left, opening + 0.052, 0.83, white)
    bottom = y + opening / 2
  }
  b.box(0, (bottom + h) / 2, -0.34, span + 0.1, h - bottom, 0.83, white)
}

function curvedRoof(b, w, d, y, rise, kind) {
  const glass = kind === 'canopyGlass'
  const sections = glass ? 20 : 16
  const height = x => y + rise * (1 - Math.abs(x / (w / 2)) ** 1.53)
  for (let i = 0; i < sections; i++) {
    const a = (i / sections - 0.5) * w, c = a + w / sections
    const ay = height(a), cy = height(c)
    const length = Math.hypot(c - a, cy - ay)
    const roll = Math.atan2(cy - ay, c - a)
    const color = glass ? '#9eaaab' : i % 3 === 0 ? '#955c5f' : '#8b5158'
    b.part(kind, (a + c) / 2, (ay + cy) / 2, 0,
      length + 0.035, glass ? 0.12 : 0.19, d, color, 0, 0, roll)
    for (const z of [-1, 1]) {
      if (!glass) b.box((a + c) / 2, (y + (ay + cy) / 2) / 2, z * (d / 2 - 0.12),
        c - a + 0.016, (ay + cy) / 2 - y, 0.12, '#e2d9d0')
      b.box((a + c) / 2, (ay + cy) / 2 + 0.075, z * d / 2,
        length + 0.06, 0.14, 0.10, glass ? '#c2c6c1' : '#71434c', 0, 0, roll)
    }
  }
  const ribs = Math.floor(d / 1.08)
  for (let i = 1; i < ribs; i++) {
    const z = (i / ribs - 0.5) * d
    for (let j = 0; j < 12; j++) {
      const a = (j / 12 - 0.5) * w, c = a + w / 12
      bar(b, [a, height(a) + 0.105, z], [c, height(c) + 0.105, z],
        glass ? 0.072 : 0.047, glass ? '#bac1bd' : '#986469')
    }
  }
}

export function buildLibrary(b, p, kit) {
  const { w, d, deck, bodyDepth, bodyZ, auditorium, skylight, entrance } = libraryLayout
  const body = b.at(0, bodyZ)
  atrium(body, w - 1.47, bodyDepth - 1.47, deck)
  for (const [i, [face, span]] of edges(body, w, bodyDepth).entries()) {
    if (i === 0) continue
    libraryElevation(face, span, deck)
    roofEdge(face, span, deck, 0.54, '#c4bcb2', white)
  }

  // Green slit windows and four claret vaults distinguish the stair enclosures.
  for (const { x, z, w, d, base, rise } of libraryVaults) {
    const tower = b.at(x, z)
    const front = z > 0
    const bottom = front ? 0 : deck
    tower.box(0, (base + bottom) / 2, 0, w - 0.29, base - bottom, d - 0.29, white)
    if (front) {
      const face = tower.at(0, d / 2)
      for (let i = 0; i < 5; i++) {
        const y = deck * (0.135 + i * 0.183)
        face.box(0, y, 0.005, 1.32, 2.35, 0.12, '#527367')
        face.box(0, y, 0.079, 0.072, 2.33, 0.07, '#caccba')
        face.box(0, y + 0.52, 0.079, 1.32, 0.062, 0.071, '#caccba')
        face.box(0, y - 1.22, 0.21, 1.68, 0.14, 0.53, stone)
        face.box(0, y - 1.51, 0.11, w - 0.18, 0.07, 0.13, '#a07b7c')
      }
    }
    curvedRoof(tower, w + 0.57, d + 0.61, base, rise, 'box')
  }

  for (const side of [-1, 1]) {
    const flank = b.at(side * 22.15, 21.38)
    flank.box(0, deck / 2, -0.5, 6.42, deck, 6.93, white)
    libraryElevation(flank.at(0, 3.82), 6.99, deck, { bays: [[0, 4.42]] })
    roofSlab(flank, 6.88, 7.65, deck)
  }

  const fore = b.at(0, d / 2)
  fore.box(0, deck * 0.877, -4.14, 24.3, deck * 0.246, 6.48, white)
  libraryElevation(fore, 24.3, deck, {
    bays: [[0, 18.35]], base: deck * 0.754, rows: [deck * 0.796, deck * 0.938], opening: deck * 0.067,
  })
  // The entrance wall sits back beneath the bridge. Four burgundy fins show
  // across the height of the glazed recess in the oblique campus photograph.
  fore.box(0, deck * 0.383, -6.4, 24.3, deck * 0.766, 1.12, stone)
  fore.box(0, deck * 0.375, -5.74, 13.2, deck * 0.63, 0.15, '#58686a')
  for (const x of [-6.38, -3.34, 0, 3.34, 6.38])
    fore.box(x, deck * 0.383, -5.4, 0.27, deck * 0.645, 0.56, claret)
  for (const y of [5.9, 9.24, 13.10, 16.8])
    fore.box(0, y, -5.64, 13.2, 0.092, 0.14, '#a69a8d')
  roofSlab(fore.at(0, -3.66), 24.4, 7.2, deck)
  roofEdge(fore, 24.4, deck, 0.54, '#c4bcb2', white)

  const entry = b.at(entrance[0], d / 2 + 0.08)
  entry.box(0, 1.71, 0.012, 5.45, 3.42, 0.19, white)
  entryGlazing(entry.at(0, 0.12), 5.08, 0.42)
  entry.box(0, 0.21, 0.65, 5.86, 0.42, 1.48, '#c2b9a8')
  entry.box(0, 3.64, 0.73, 5.9, 0.25, 1.78, stone)
  entranceSteps(entry.at(0, 1.25), 5.88, 0.42, 2)
  fore.box(0, 0.12, 1.74, w, 0.2, 5.92, '#c3b4a2')

  kit.owner('auditorium')
  auditoriumPortal(b.at(auditorium.x, auditorium.z))
  kit.owner(p.id)

  const ridge = b.at(skylight.x, skylight.z)
  curvedRoof(ridge, skylight.w, skylight.d, deck + 0.12, skylight.rise, 'canopyGlass')
  for (const { x, z, w, d } of libraryArrays) solarRow(b.at(x, z), w, deck, 7, d, 0.19)
}
