import { edges, entranceSteps, openEntryGlazing, passageFloor, roofEdge, roofSlab, wingWithVestibule } from './block-details.js'
import { examinationCell, libraryArrays, libraryLayout, libraryVaults } from './library-layout.js'
import { solarRow } from './roof-details.js'
import { auditoriumHall, libraryPassage } from './walk-interior-layouts.js'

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
function atrium(b, w, d, h, kit) {
  const lightW = w * 0.5,
    lightD = d * 0.5
  const sideW = (w - lightW) / 2,
    endD = (d - lightD) / 2
  b.box(0, 0.14, 0, w, 0.28, d, '#d8d5c9')
  for (const sign of [-1, 1]) {
    const wing = b.at((sign * (w - sideW)) / 2, 0)
    if (sign < 0) wing.box(0, h / 2, 0, sideW, h, d, white)
    else {
      const { x, width, height, z0, z1 } = libraryPassage
      const inside = lightW / 2, outside = w / 2
      const lo = x - width / 2, hi = x + width / 2
      const start = z0 - libraryLayout.bodyZ, turn = z1 - libraryLayout.bodyZ
      for (const [x0, x1, near, far, base] of [
        [inside, outside, -d / 2, start, 0],
        [inside, outside, start, d / 2, height],
        [inside, lo, turn, d / 2, 0],
        [hi, outside, turn, d / 2, 0],
      ]) b.box((x0 + x1) / 2, (h + base) / 2, (near + far) / 2, x1 - x0, h - base, far - near, white)
    }
    roofSlab(wing, sideW, d, h)
    const end = b.at(0, (sign * (d - endD)) / 2)
    // The auditorium hall takes the two lower floors of the front block.
    const base = sign > 0 ? auditoriumHall.top : 0
    if (sign > 0) kit.walkCover('auditorium')
    end.box(0, (h + base) / 2, 0, lightW, h - base, endD, white)
    roofSlab(end, lightW, endD, h)
    kit.walkCover(null)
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

// Central Auditorium hall, from the university campus film (0:33-0:38): tiered
// rows of red upholstered seats in three blocks with red-carpeted aisles, slate
// grey walls, wooden double doors at the top of the seating and a white ceiling
// with recessed lights. It fills the two lower floors of the library's front
// block behind the auditorium portal, which opens onto the top cross aisle.

function auditoriumInterior(b, kit) {
  const { x0, x1, z0, z1, top, landing, door } = auditoriumHall
  const slate = '#56625f', upper = '#7c8784', red = '#9b1f27', seatRed = '#8e1d24', carpet = '#b3302d'
  const cx = (x0 + x1) / 2, w = x1 - x0
  // Shell: stage wall, closing walls at the front corners, ceiling lights.
  b.box(cx, (0.14 + top) / 2, z0 + 0.15, w, top - 0.14, 0.3, slate)
  for (const x of [x0 - 0.15, x1 + 0.15]) b.box(x, (0.14 + top) / 2, (17.0 + z1) / 2, 0.3, top - 0.14, z1 - 17.0 + 0.1, slate)
  // Side walls: dark slate dado, lighter panels above, on the side wings' faces.
  for (const [x, s] of [[x0 + 0.04, 1], [x1 - 0.04, -1]]) {
    b.box(x, 2.6, (z0 + z1) / 2, 0.06, 4.9, z1 - z0, slate)
    b.box(x, 7.4, (z0 + z1) / 2, 0.06, 4.6, z1 - z0, upper)
    for (let z = z0 + 1.5; z < z1 - 1; z += 2.4) b.box(x + s * 0.06, 5.2, z, 0.08, 0.5, 0.3, '#f1ede0')
  }
  kit.walkCover('auditorium')
  for (let x = x0 + 1.6; x < x1 - 1; x += 3.1)
    for (let z = z0 + 1.2; z < z1 - 0.6; z += 2.2) b.box(x, top - 0.04, z, 0.6, 0.04, 0.6, '#f6f3e6')
  kit.walkCover(null)
  // Stage with a backdrop and lectern; red carpet before it.
  const stageD = 2.6
  b.box(cx, 0.6, z0 + 0.3 + stageD / 2, w, 1.0, stageD, '#7a5a40')
  b.box(cx, 1.12, z0 + 0.3 + stageD / 2, w, 0.04, stageD, '#8b6a4c')
  b.box(cx, 4.6, z0 + 0.32, w * 0.62, 5.2, 0.05, '#e7e2d6')
  b.box(cx + 4, 1.6, z0 + 1.8, 0.8, 1.0, 0.6, '#5e4433')
  const frontZ = z0 + 0.3 + stageD
  b.box(cx, 0.2, frontZ + 0.6, w, 0.12, 1.2, carpet)
  // Tiers: a top cross aisle at the portal's landing, then rows stepping down.
  const rows = 8, rowD = 0.92, crossD = z1 - (z1 - 0.84)
  const rise = (landing - 0.3) / rows
  b.box(cx, (0.14 + landing) / 2, z1 - 0.42, w, landing - 0.14, 0.84, '#62686a')
  b.box(cx, landing + 0.01, z1 - 0.42, w, 0.02, 0.84, carpet)
  const aisles = [-4.6, 4.6]
  for (let r = 0; r < rows; r++) {
    const zr = z1 - 0.84 - (r + 0.5) * rowD, y = landing - (r + 1) * rise
    b.box(cx, (0.14 + y) / 2, zr, w, y - 0.14, rowD, '#5d6264')
    for (const a of aisles) b.box(a, y + 0.01, zr, 1.2, 0.02, rowD, carpet)
    // Seats: three blocks between the aisles.
    for (const [s0, s1] of [[x0 + 0.4, aisles[0] - 0.7], [aisles[0] + 0.7, aisles[1] - 0.7], [aisles[1] + 0.7, x1 - 0.4]]) {
      const n = Math.floor((s1 - s0) / 0.56)
      for (let i = 0; i < n; i++) {
        const sx = s0 + (i + 0.5) * (s1 - s0) / n
        b.box(sx, y + 0.45, zr - 0.05, 0.5, 0.14, 0.46, seatRed)
        b.box(sx, y + 0.8, zr + 0.2, 0.5, 0.7, 0.12, red)
      }
      b.box((s0 + s1) / 2, y + 0.22, zr - 0.05, s1 - s0, 0.3, 0.3, '#3f3a38')
    }
  }
  // Wooden double doors on the front wall, the portal door open.
  for (const dx of [door[0], -9.2, 9.2]) {
    const open = dx === door[0]
    if (!open) b.box(dx, landing + 1.35, z1 - 0.04, 2.0, 2.7, 0.06, '#6e4a30')
    b.box(dx, landing + 2.85, z1 - 0.06, 2.4, 0.18, 0.1, '#5a3c26')
    for (const s of [-1, 1]) b.box(dx + s * 1.15, landing + 1.4, z1 - 0.06, 0.12, 2.8, 0.1, '#5a3c26')
  }
}

function auditoriumPortal(b) {
  // The university campus film (00:31) and a 2026 reel frame (Instagram,
  // @integralunilko_official) show a white star-shaped surround with a maroon
  // edge, a deep arched canopy of maroon diamond lattice over pale panels, silver
  // collapsible grilles in the side bays, and a broad granite stair divided by
  // stainless rails and planter strips above red-brick paving.
  const red = '#8e3f38', granite = '#9b968c', steel = '#c9d0cd'
  const landing = 1.5
  // Back wall, landing and the white ledge above the doors.
  // Back wall, opened at the central doors onto the hall's top cross aisle.
  const gap = auditoriumHall.door[1] / 2
  for (const s of [-1, 1]) b.box(s * (8.3 + gap) / 2, 3.4, -0.38, 8.3 - gap, 6.8, 0.62, '#ede9db')
  b.box(0, (landing + 3.1 + 6.8) / 2, -0.38, 2 * gap, 6.8 - landing - 3.1, 0.62, '#ede9db')
  b.box(0, landing / 2, 0.55, 16.2, landing, 1.9, granite)
  b.box(0, landing + 0.02, 0.55, 16.2, 0.04, 1.9, '#b3ada2')
  b.box(0, landing + 5.25, 0.55, 16.4, 0.32, 1.6, '#f3f1ea')
  // Central doors and side bays with silver collapsible grilles.
  for (const s of [-1, 1]) b.box(s * (gap + 0.05), landing + 1.55, 0.25, 0.08, 3.0, 1.2, '#3a4545', s * 0.3)
  for (const side of [-1, 1]) {
    const x = side * 5.3
    b.box(x, landing + 1.7, -0.04, 4.0, 3.4, 0.16, '#3d4746')
    for (let j = 0; j < 9; j++) b.box(x - 1.8 + j * 0.45, landing + 1.7, 0.08, 0.05, 3.3, 0.05, steel)
    for (let j = 0; j < 7; j++) {
      const t = -1.7 + j * 0.56
      b.box(x, landing + 1.7 + t * 0.5, 0.1, 4.0, 0.035, 0.035, steel, 0, 0, 0.6)
      b.box(x, landing + 1.7 + t * 0.5, 0.11, 4.0, 0.035, 0.035, steel, 0, 0, -0.6)
    }
    b.box(x, landing + 3.6, 0.0, 4.2, 0.3, 0.3, '#e6e1d4')
  }
  // Star-shaped surround, scaled from the film, raised on the landing.
  const k = 1.32
  const outline = [
    [-2.85, 0], [-2.85, 1.31], [-4.1, 2.35], [-2.84, 3.43], [-2.84, 4.75], [-1.0, 4.75],
    [0, 5.98], [1.0, 4.75], [2.84, 4.75], [2.84, 3.43], [4.1, 2.35], [2.85, 1.31], [2.85, 0],
  ].map(([x, y]) => [x * k * 0.82, y * k * 0.82 + landing])
  for (let i = 1; i < outline.length; i++) {
    const [ax, ay] = outline[i - 1], [cx, cy] = outline[i]
    const length = Math.hypot(cx - ax, cy - ay), roll = Math.atan2(cy - ay, cx - ax)
    b.box((ax + cx) / 2, (ay + cy) / 2, 0.75, length + 0.12, 0.62, 1.45, '#f2eee4', 0, 0, roll)
    b.box((ax + cx) / 2, (ay + cy) / 2, 1.5, length + 0.12, 0.66, 0.08, red, 0, 0, roll)
    b.box((ax + cx) / 2, (ay + cy) / 2, 0.75, length + 0.12, 0.08, 1.46, red, 0, 0, roll)
  }
  b.box(0, landing + 3.75, 0.7, 4.6, 0.95, 0.3, red)
  // Deep arched canopy: pale panels under a maroon diamond lattice.
  const span = 8.6, depth = 5.4
  const arch = x => 8.7 + 1.55 * (1 - (x / span) ** 2)
  const segments = 14
  for (let i = 0; i < segments; i++) {
    const ax = -span + i * 2 * span / segments, cx = ax + 2 * span / segments
    const ay = arch(ax), cy = arch(cx)
    const slope = Math.atan2(cy - ay, cx - ax), len = Math.hypot(cx - ax, cy - ay)
    b.part('canopyGlass', (ax + cx) / 2, (ay + cy) / 2, depth / 2, len, 0.08, depth, '#efe6cf', 0, 0, slope)
    for (const z of [0.1, depth / 2, depth]) bar(b, [ax, ay + 0.06, z], [cx, cy + 0.06, z], z === depth ? 0.2 : 0.1, red)
    for (const [z0, z1] of [[0.1, depth / 2], [depth / 2, depth]]) {
      bar(b, [ax, ay + 0.1, z0], [cx, cy + 0.1, z1], 0.09, red)
      bar(b, [ax, ay + 0.1, z1], [cx, cy + 0.1, z0], 0.09, red)
    }
  }
  for (const s of [-1, 1]) {
    bar(b, [s * span, arch(span), depth], [s * (span + 0.4), arch(span) - 2.2, 0.3], 0.18, red)
    b.box(s * (span + 0.35), arch(span) - 1.1, -0.05, 0.5, 2.6, 0.5, '#e6e1d4')
  }
  // Broad granite stair in three lanes with stainless rails and planter strips.
  const steps = 9, tread = 0.46, rise = landing / steps
  for (let i = 0; i < steps; i++) {
    const h = landing - (i + 1) * rise
    if (h <= 0) continue
    b.box(0, h / 2, 1.5 + i * tread + tread / 2, 16.2, h, tread + 0.02, granite)
    b.box(0, h + 0.012, 1.5 + (i + 1) * tread - 0.14, 16.2, 0.03, 0.26, '#c3bdb1')
  }
  const run = steps * tread
  for (const x of [-7.6, -2.4, 2.4, 7.6]) {
    bar(b, [x, landing + 0.95, 1.3], [x, 0.95, 1.5 + run], 0.07, steel)
    for (const t of [0, 0.33, 0.66, 1]) {
      const z = 1.3 + t * (run + 0.2), base = landing * (1 - t)
      b.cylinder(x, base + 0.47, z, 0.06, 0.95, 0.06, steel)
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps - 1; i++) {
      const h = landing - (i + 1) * rise, z = 1.5 + i * tread + tread / 2
      b.box(s * 3.05, h + 0.12, z, 0.9, 0.24, tread, '#8a6a4f')
      b.part('bush', s * 3.05, h + 0.45, z, 0.85, 0.55, tread + 0.1, i % 2 ? '#5f8a4a' : '#6f9958')
    }
    for (const x of [1.9, 3.1, 6.4, 7.4]) {
      b.cylinder(s * x, landing + 0.25, 0.9, 0.5, 0.5, 0.5, '#a5603f')
      b.part('crown', s * x, landing + 0.8, 0.9, 0.85, 0.9, 0.85, '#5d8a4e')
    }
  }
  // Red-brick apron at the foot of the stair.
  b.box(0, 0.06, 1.5 + run + 2, 18, 0.1, 4, '#a8604e')
  for (let i = 0; i < 5; i++) b.box(0, 0.115, 1.5 + run + 0.4 + i * 0.8, 17.8, 0.012, 0.36, '#b8705c')
}

// A 2026 drone reel (Instagram, @integralunilko_official) shows the ribbon
// windows filled with close-set maroon-brown louvres behind white fins.
function recessedBand(b, width, y, height, gap) {
  const count = Math.max(2, Math.round(width / gap))
  const pitch = width / count
  b.box(0, y, -0.69, width, height, 0.12, '#5e4644')
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * pitch
    const color = ['#8a5f5b', '#9a7068', '#83605d', '#93675f'][i % 4]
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
  atrium(body, w - 1.47, bodyDepth - 1.47, deck, kit)
  const galleryEdge = (bodyDepth - 1.47) / 4 - 1
  for (const side of [-1, 1]) for (const x of [-4.37, 0, 4.37])
    kit.light?.(p.x + x, deck / 5 - .09, p.z + bodyZ + side * galleryEdge, 'building')
  kit.light?.(p.x + entrance[0], 3.44, p.z + d / 2 + .73, 'building')
  for (const [i, [face, span]] of edges(body, w, bodyDepth).entries()) {
    if (i === 0) continue
    libraryElevation(face, span, deck)
    roofEdge(face, span, deck, 0.54, '#c4bcb2', white)
  }

  const {x: doorX, width: doorWidth, height: doorHeight} = libraryPassage
  function entryWall(wall, centerX, width, depth, height, z = 0) {
    const lo = centerX - width / 2, hi = centerX + width / 2
    wall.box(0, (height + doorHeight) / 2, z, width, height - doorHeight, depth, white)
    for (const [a, c] of [[lo, Math.min(hi, doorX - doorWidth / 2)], [Math.max(lo, doorX + doorWidth / 2), hi]]) {
      if (c > a) wall.box((a + c) / 2 - centerX, doorHeight / 2, z, c - a, doorHeight, depth, white)
    }
  }

  // Green slit windows and four claret vaults distinguish the stair enclosures.
  for (const { x, z, w, d, base, rise } of libraryVaults) {
    const tower = b.at(x, z)
    const front = z > 0
    const bottom = front ? 0 : deck
    if (front && x > 0) entryWall(tower, x, w - 0.29, d - 0.29, base)
    else if (front) wingWithVestibule(tower, w - .29, d - .29, 0, base, white,
      { x: 0, width: 2.55, head: 3.2, depth: examinationCell.depth })
    else tower.box(0, (base + bottom) / 2, 0, w - 0.29, base - bottom, d - 0.29, white)
    if (front) {
      const face = tower.at(0, d / 2)
      for (let i = 0; i < 5; i++) {
        const y = deck * (0.135 + i * 0.183) + (x < 0 && i === 0 ? .52 : 0)
        face.box(0, y, 0.005, 1.32, 2.35, 0.12, '#527367')
        face.box(0, y, 0.079, 0.072, 2.33, 0.07, '#caccba')
        face.box(0, y + 0.52, 0.079, 1.32, 0.062, 0.071, '#caccba')
        face.box(0, y - 1.22, 0.21, 1.68, 0.14, 0.53, stone)
        face.box(0, y - 1.51, 0.11, w - 0.18, 0.07, 0.13, '#a07b7c')
      }
    }
    curvedRoof(tower, w + 0.57, d + 0.61, base, rise, 'box')
  }

  // Red entrance steps and the separate west-tower Examination Cell door.
  const exam = b.at(examinationCell.x, examinationCell.z)
  openEntryGlazing(exam, 2.23, .44, 2.41)
  passageFloor(exam, 2.55, -examinationCell.depth, .54, .44)
  for (let i = 0; i < 3; i++) {
    const top = .44 - i * .115
    exam.box(0, top / 2, .33 + i * .37, 2.62, top, .4, '#983d32')
  }
  exam.box(0, 3.19, .42, 2.72, .15, 1.12, '#ded7c9')
  for (const side of [-1, 1]) {
    for (const z of [.49, 1.04]) exam.box(side * 1.26, .63, z, .06, 1.01, .06, '#b0b5b1')
    exam.box(side * 1.26, 1.12, .77, .08, .066, .67, '#acb4b3')
  }

  for (const side of [-1, 1]) {
    const flank = b.at(side * 22.15, 21.38)
    if (side > 0) entryWall(flank, 22.15, 6.42, 6.93, deck, -0.5)
    else flank.box(0, deck / 2, -0.5, 6.42, deck, 6.93, white)
    const face = flank.at(0, 3.82)
    if (side > 0) entryWall(face, 22.15, 6.99, .83, doorHeight + .05, -.34)
    libraryElevation(face, 6.99, deck, { bays: [[0, 4.42]], base: side > 0 ? doorHeight : 0 })
    roofSlab(flank, 6.88, 7.65, deck)
  }

  const fore = b.at(0, d / 2)
  fore.box(0, deck * 0.877, -4.14, 24.3, deck * 0.246, 6.48, white)
  libraryElevation(fore, 24.3, deck, {
    bays: [[0, 18.35]], base: deck * 0.754, rows: [deck * 0.796, deck * 0.938], opening: deck * 0.067,
  })
  // The entrance wall sits back beneath the bridge. Four burgundy fins show
  // across the height of the glazed recess in the oblique campus photograph.
  // A doorway at the auditorium portal passes through the stone wall and glazing.
  const [dx, dw] = auditoriumHall.door, dl = auditoriumHall.landing
  const cut = (y, z, w, h, d, color, cx = 0) => {
    const a = cx - w / 2, c = cx + w / 2, g0 = dx - dw / 2, g1 = dx + dw / 2
    for (const [p, q] of [[a, Math.max(a, g0)], [Math.min(c, g1), c]]) if (q - p > 0.05) fore.box((p + q) / 2, y, z, q - p, h, d, color)
    const b0 = y - h / 2, top = dl + 3.0
    if (b0 < top && y + h / 2 > top) fore.box(dx, (top + y + h / 2) / 2, z, dw, y + h / 2 - top, d, color)
  }
  cut(deck * 0.383, -6.4, 24.3, deck * 0.766, 1.12, stone)
  cut(deck * 0.375, -5.74, 13.2, deck * 0.63, 0.15, '#58686a')
  for (const x of [-6.38, -3.34, 0, 3.34, 6.38])
    if (Math.abs(x - dx) > dw / 2 + 0.2) fore.box(x, deck * 0.383, -5.4, 0.27, deck * 0.645, 0.56, claret)
  fore.box(dx, dl / 2, -4.2, dw, dl, 5.6, '#b7b1a6')
  for (const y of [5.9, 9.24, 13.10, 16.8])
    fore.box(0, y, -5.64, 13.2, 0.092, 0.14, '#a69a8d')
  roofSlab(fore.at(0, -3.66), 24.4, 7.2, deck)
  roofEdge(fore, 24.4, deck, 0.54, '#c4bcb2', white)

  const entry = b.at(entrance[0], d / 2 + 0.08)
  for (const side of [-1, 1]) {
    entry.box(side * (doorWidth + 5.45) / 4, 1.71, 0.012, (5.45 - doorWidth) / 2, 3.42, 0.19, white)
    entry.box(side * (doorWidth / 2 - .06), 1.6, .46, .09, 2.36, .82, '#658580')
  }
  entry.box(0, 0.21, 0.65, 5.86, 0.42, 1.48, '#c2b9a8')
  entry.box(0, 3.64, 0.73, 5.9, 0.25, 1.78, stone)
  entranceSteps(entry.at(0, 1.25), 5.88, 0.42, 2)
  // Foundation between the entry and the reading-court slab, level with the outdoor apron.
  const passageStart = bodyZ + bodyDepth / 2 - 1.5
  b.box(doorX, .11, (passageStart + d / 2) / 2, doorWidth, .22, d / 2 - passageStart, '#d8d5c9')
  fore.box(0, 0.12, 1.74, w, 0.2, 5.92, '#c3b4a2')

  auditoriumInterior(b, kit)
  kit.owner('auditorium')
  auditoriumPortal(b.at(auditorium.x, auditorium.z))
  kit.owner(p.id)

  const ridge = b.at(skylight.x, skylight.z)
  kit.walkCover('library')
  curvedRoof(ridge, skylight.w, skylight.d, deck + 0.12, skylight.rise, 'canopyGlass')
  kit.walkCover(null)
  for (const { x, z, w, d } of libraryArrays) solarRow(b.at(x, z), w, deck, 7, d, 0.19)
}
