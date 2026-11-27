// Facades are constructed in building-local metres. Each frame's +z points
// out of its elevation. The model kit applies the mapped building bearing.
const stucco = '#eeeae1'
const white = '#f2f0e9'
const concrete = '#b6b7b1'
const frame = '#d3d5ce'
const glass = '#586e76'
const glassDark = '#495c65'
const blue = '#5e92b5'
const claret = '#935358'

// Center, width and depth of the connected wings in local metres.
export const blockBWings = [
  [4, -23, 124, 18],
  [4, 10, 124, 13],
  [-52, -5.3, 12, 18.5],
  [60, -5.3, 12, 18.5],
  [3, -5.3, 9, 18.5],
  [-14.3, 26.4, 9.2, 19.8],
  [26.3, 26.4, 9.2, 19.8],
  [6, 41.55, 50, 10.9],
]

function basis(part, x = 0, z = 0, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const emit = (
    shape,
    px,
    y,
    pz,
    w,
    h,
    d,
    color,
    angle = 0,
    pitch = 0,
    roll = 0,
  ) =>
    part(
      shape,
      x + c * px + s * pz,
      y,
      z - s * px + c * pz,
      w,
      h,
      d,
      color,
      yaw + angle,
      pitch,
      roll,
    )
  return {
    part: emit,
    box: (...args) => emit('box', ...args),
    cylinder: (...args) => emit('cylinder', ...args),
    at: (dx, dz, angle = 0) => basis(emit, dx, dz, angle),
  }
}

function roofDeck(b, w, d, h, wall = white) {
  b.box(0, h + 0.12, 0, w + 0.5, 0.24, d + 0.5, concrete)
  for (const s of [-1, 1]) {
    b.box(0, h + 0.44, (s * d) / 2, w + 0.34, 0.62, 0.3, wall)
    b.box((s * w) / 2, h + 0.44, 0, 0.3, 0.62, d + 0.34, wall)
    b.box(0, h + 0.8, (s * d) / 2, w + 0.56, 0.14, 0.48, '#dddcd2')
    b.box((s * w) / 2, h + 0.8, 0, 0.48, 0.14, d + 0.56, '#dddcd2')
  }
}

function elevation(b, w, d, side) {
  return [
    () => b.at(0, d / 2),
    () => b.at(w / 2, 0, Math.PI / 2),
    () => b.at(0, -d / 2, Math.PI),
    () => b.at(-w / 2, 0, -Math.PI / 2),
  ][side]()
}

// Dark continuous glass behind deep spandrels and repeated inset frames.
function ribbon(b, width, y, height, spacing = 1.42, mullion = frame) {
  b.box(0, y, 0.025, width, height, 0.13, glassDark)
  const count = Math.max(2, Math.round(width / spacing))
  const step = width / count
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step - width / 2
    b.box(
      x,
      y,
      0.097,
      step - 0.1,
      height - 0.13,
      0.04,
      i % 4 === 1 ? '#839599' : glass,
    )
    b.box(x - step / 2 + 0.02, y, 0.14, 0.09, height, 0.105, mullion)
  }
  b.box(0, y - height / 2 - 0.04, 0.17, width + 0.3, 0.15, 0.51, '#d2d3ca')
}

function windows(b, w, floor, floors, pointed = false) {
  const n = Math.max(1, Math.floor((w - 1.3) / 3.3))
  const bay = (w - 1.3) / n
  for (let level = 0; level < floors; level++) {
    const y = (level + 0.55) * floor
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * bay
      const width = Math.min(2.5, bay * 0.68),
        height = floor * 0.51
      b.box(x, y, 0.06, width + 0.26, height + 0.22, 0.15, '#d0d4cd')
      b.box(x, y, 0.16, width, height, 0.08, i % 3 === 1 ? '#859b9f' : glass)
      b.box(x, y, 0.23, 0.09, height, 0.08, frame)
      b.box(x, y + 0.18 * height, 0.24, width, 0.075, 0.08, frame)
      if (pointed)
        b.part(
          'pointedOpening',
          x,
          y,
          0.28,
          width + 0.2,
          height + 0.12,
          0.2,
          stucco,
        )
      b.box(x, y - height / 2, 0.27, width + 0.38, 0.12, 0.48, '#d8d9cd')
    }
  }
}

function wing(b, w, d, h, options = {}) {
  const { floors = 3, blank = [], wall = stucco, pointed = false } = options
  b.box(0, 0.15, 0, w + 0.45, 0.3, d + 0.45, '#aaa9a0')
  b.box(0, h / 2, 0, w, h, d, wall)
  for (let f = 1; f < floors; f++)
    b.box(0, (f * h) / floors, 0, w + 0.19, 0.16, d + 0.19, '#d1d3c9')
  for (let side = 0; side < 4; side++) {
    if (!blank.includes(side))
      windows(
        elevation(b, w, d, side),
        side % 2 ? d : w,
        h / floors,
        floors,
        pointed,
      )
  }
  roofDeck(b, w, d, h, wall)
}

function steps(b, width, y = 0.62) {
  for (let i = 0; i < 4; i++) {
    const h = (y * (i + 1)) / 4
    b.box(0, h / 2, 2 - i * 0.43, width + 0.1, h, 0.47, '#b9b4a8')
  }
  b.box(0, y / 2, 0.3, width, y, 0.68, '#c3bdaf')
}

function photovoltaics(b, width, depth, y) {
  const cols = Math.max(1, Math.floor(width / 2.4))
  const rows = Math.max(1, Math.floor(depth / 2.85))
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = ((col + 0.5 - cols / 2) * width) / cols
      const z = ((row + 0.5 - rows / 2) * depth) / rows
      b.box(
        x,
        y + 0.31,
        z,
        width / cols - 0.1,
        0.13,
        depth / rows - 0.18,
        (row + col) % 5 === 0 ? '#57759d' : '#4c688e',
        0,
        -0.105,
      )
      b.box(
        x,
        y + 0.4,
        z,
        0.045,
        0.042,
        depth / rows - 0.22,
        '#b6c1cc',
        0,
        -0.105,
      )
    }
  }
}

function stairHead(b, w, d, h) {
  b.box(0, h + 1.05, 0, w, 2.1, d, white)
  b.box(0, h + 2.17, 0, w + 0.46, 0.22, d + 0.46, '#d4d1bf')
  b.box(0, h + 1.02, d / 2 + 0.03, w * 0.31, 1.85, 0.14, '#7c8a87')
}

function blockB(b, p) {
  // Overture outline has a broad northern complex and a narrower 50 m
  // projection to the south. The two connected courts appear in the aerial.
  const h = p.h * 0.83
  for (const [x, z, w, d] of blockBWings.slice(0, -1)) {
    const section = b.at(x, z)
    wing(section, w, d, h, { floors: 2, pointed: true })
    section.box(0, h - 0.04, 0, w + 0.43, 0.19, d + 0.44, blue)
    if (w > 40) {
      for (const sign of [-1, 1])
        photovoltaics(
          section.at(sign * w * 0.26, 0),
          w * 0.39,
          d * 0.71,
          h + 0.48,
        )
      stairHead(section.at(0, 0), 5, 4.1, h + 0.3)
    } else photovoltaics(section, w * 0.68, d * 0.72, h + 0.48)
  }
  const [frontX, frontZ, w, d] = blockBWings.at(-1)
  const front = b.at(frontX, frontZ)
  const floor = h * 0.49
  front.box(0, floor / 2, -1.45, w, floor, d - 2.9, white)
  front.box(0, (h + floor) / 2, 0, w, h - floor, d, white)
  for (const side of [1, 2, 3])
    windows(elevation(front, w, d, side), side % 2 ? d : w, h / 2, 2, true)
  const face = front.at(0, d / 2)
  const recessed = face.at(0, -2.9)
  windows(recessed, w - 3, floor, 1, true)
  for (let i = -6; i <= 6; i++) {
    const x = (i * (w - 1.6)) / 12
    face.box(x, floor * 0.49, -0.53, 0.55, floor, 0.72, white)
    face.box(x, 0.56, -0.53, 0.7, 1.12, 0.86, '#7192a7')
  }
  const count = 21
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5 - count / 2) * (w - 0.7)) / count,
      y = floor + (h - floor) * 0.51
    face.box(x, y, 0.045, 1.49, (h - floor) * 0.63, 0.15, glassDark)
    face.part(
      'pointedOpening',
      x,
      y,
      0.18,
      1.72,
      (h - floor) * 0.68,
      0.26,
      white,
    )
    face.box(x, y - 0.2, 0.34, 0.072, (h - floor) * 0.41, 0.075, '#c5d2d1')
  }
  for (const y of [floor, h - 0.08]) {
    face.box(0, y + 0.12, 0.28, w + 0.65, 0.41, 0.83, white)
    face.box(0, y + 0.28, 0.67, w + 0.65, 0.13, 0.1, blue)
  }
  // Projecting nameboard balcony and the white-and-blue recessed entry.
  face.box(0, floor - 0.02, 0.7, w * 0.53, 0.42, 1.85, white)
  for (let i = -8; i <= 8; i++)
    face.box(i * w * 0.029, floor + 0.43, 1.54, 0.17, 0.75, 0.16, white)
  face.box(0, floor + 0.8, 1.55, w * 0.52, 0.13, 0.27, white)
  face.box(0, floor + 0.08, 1.65, w * 0.51, 0.22, 0.12, blue)
  roofDeck(front, w, d, h)
  photovoltaics(front.at(-11, 0), 22, 7.7, h + 0.48)
  photovoltaics(front.at(14, 0), 17, 7.7, h + 0.48)
  stairHead(front.at(2, -2.6), 4, 3.3, h + 0.32)
  steps(face.at(0, 0.04), w * 0.35, 0.37)
  // Small split AC units and blue glazed planters line the photographed porch.
  for (const x of [-18.2, -14.1, -9.9, 10.8, 15.1, 20.3]) {
    face.box(x, 6.06, 0.23, 0.85, 0.62, 0.46, '#b5b7ad')
    face.cylinder(x, 6.07, 0.48, 0.4, 0.1, 0.4, '#747f80', 0, Math.PI / 2)
    face.cylinder(x, 0.43, 0.83, 0.69, 0.58, 0.69, '#5685a5')
    face.part('bush', x, 1.11, 0.83, 0.91, 1.18, 0.83, '#6c8655')
  }
  for (const [x, z, w, d] of [
    [-24, -5.1, 38, 16],
    [29, -5.1, 36, 16],
    [6, 26, 25, 16],
  ]) {
    b.box(x, 0.11, z, w, 0.13, d, '#b1b99d')
    b.box(x, 0.19, z, w - 2.3, 0.08, d - 2.3, '#839c73')
    b.box(x, 0.25, z, w, 0.065, 1.12, '#cec6ac')
  }
}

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
    roofDeck(wing, sideW, d, h)
    const end = b.at(0, (sign * (d - endD)) / 2)
    end.box(0, h / 2, 0, lightW, h, endD, white)
    roofDeck(end, lightW, endD, h)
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
    for (let j = 0; j < 3; j++) {
      const x = s * (5.0 + j * 0.9)
      b.cylinder(x, 1.57, 1.0, 0.49, 0.51, 0.49, '#a77652')
      b.part('bush', x, 1.99, 1, 0.62, 0.9, 0.62, '#718560')
    }
  }
}

function library(b, p, kit) {
  const { w, d, h } = p
  const depth = d - 7
  const body = b.at(0, -3.5)
  atrium(body, w, depth, h)
  // The long façades have narrow, closely spaced windows in depressed bands.
  for (const s of [1, 2, 3]) {
    const face = elevation(body, w, depth, s)
    const span = s % 2 ? depth : w
    for (let i = 0; i < 5; i++)
      ribbon(
        face,
        span - 2.8,
        h * (0.16 + i * 0.185),
        h * 0.083,
        1.08,
        '#c1b7af',
      )
  }
  const fore = b.at(0, d / 2 - 3.5),
    tw = w * 0.165
  for (const side of [-1, 1]) {
    const tx = side * w * 0.31
    const pier = fore.at(tx, 0)
    pier.box(0, h * 0.535, 0, tw, h * 1.07, 7, white)
    pier.part('vault', 0, h * 1.074, 0, tw + 1.05, tw * 0.9, 7.8, claret)
    const sideWing = fore.at(side * (w * 0.5 - w * 0.061), 0)
    sideWing.box(0, h * 0.5, 0, w * 0.122, h, 7, white)
    for (let i = 0; i < 5; i++) {
      ribbon(
        sideWing.at(0, 3.5),
        w * 0.098,
        h * (0.16 + i * 0.182),
        h * 0.081,
        1.01,
      )
      const y = h * (0.11 + i * 0.185)
      pier.box(0, y, 3.55, tw * 0.235, h * 0.102, 0.12, '#647e73')
      pier.box(0, y, 3.65, 0.1, h * 0.102, 0.13, '#a3b8aa')
      pier.box(0, y - h * 0.054, 3.72, tw * 0.33, 0.22, 0.43, stucco)
    }
  }
  const portalWidth = w * 0.47
  fore.box(0, h * 0.432, -3.43, portalWidth, h * 0.82, 0.32, '#d8d5ce')
  const portal = fore.at(0, -3.15)
  portal.box(0, h * 0.286, 0, portalWidth * 0.72, h * 0.49, 0.38, '#734950')
  portal.box(0, h * 0.288, 0.26, portalWidth * 0.61, h * 0.45, 0.15, glassDark)
  for (let i = -2; i <= 2; i++)
    portal.box(
      i * portalWidth * 0.12,
      h * 0.29,
      0.39,
      0.22,
      h * 0.45,
      0.14,
      '#9b7776',
    )
  for (let i = 0; i < 4; i++)
    portal.box(
      0,
      h * (0.13 + 0.1 * i),
      0.4,
      portalWidth * 0.63,
      0.16,
      0.18,
      '#a48986',
    )
  fore.box(0, h * 0.85, 0, portalWidth, h * 0.3, 7, white)
  ribbon(fore.at(0, 3.5), portalWidth * 0.78, h * 0.86, h * 0.083, 1.02)
  kit.owner('auditorium')
  auditoriumPortal(b.at(-3.5, d / 2 - 2.7))
  kit.owner(p.id)
  // A shallow grey barrel roof runs between smaller red stair enclosures.
  const roof = b.at(0, -d * 0.12)
  roof.part('skylight', 0, h + 0.27, 0, w * 0.59, 5.5, d * 0.64, '#acbfc0')
  for (let i = -4; i <= 4; i++)
    roof.part(
      'vault',
      0,
      h + 0.32,
      i * d * 0.072,
      w * 0.595,
      5.55,
      0.11,
      '#c2c6c3',
    )
  for (const sign of [-1, 1]) {
    b.box(sign * w * 0.31, h + 1.05, -d * 0.34, w * 0.15, 2.1, 6.3, white)
    b.part(
      'vault',
      sign * w * 0.31,
      h + 2.12,
      -d * 0.34,
      w * 0.17,
      w * 0.11,
      6.9,
      claret,
    )
  }
}

function stairTower(b, w, d, h, floors) {
  // Stack real landings between side cheeks. Only the upper opening has
  // the pointed head visible in the photographs of the teaching blocks.
  b.box(0, h * 0.5, -d * 0.4, w, h, d * 0.2, '#8c9390')
  for (const side of [-1, 1])
    b.box(side * (w * 0.5 - 0.35), h * 0.51, 0, 0.7, h * 1.02, d, white)
  const face = b.at(0, d / 2)
  const rise = h / floors
  for (let i = 0; i < floors; i++) {
    b.box(0, i * rise + 0.24, 0, w, 0.48, d, white)
    face.box(0, i * rise + 0.65, 0, w, 0.95, 0.43, white)
    face.box(0, i * rise + 0.25, 0.26, w + 0.14, 0.1, 0.15, '#91abb5')
    for (let j = 0; j < 9; j++) {
      b.box(
        -w * 0.23,
        i * rise + 0.33 + (j * rise) / 18,
        -d * 0.25 + j * d * 0.061,
        w * 0.4,
        0.24,
        d * 0.09,
        '#b8b7aa',
      )
      b.box(
        w * 0.23,
        i * rise + 0.33 + rise / 2 + (j * rise) / 18,
        d * 0.24 - j * d * 0.061,
        w * 0.4,
        0.24,
        d * 0.09,
        '#b8b7aa',
      )
    }
  }
  face.part(
    'pointedOpening',
    0,
    h - rise * 0.405,
    0,
    w - 0.3,
    rise * 0.79,
    0.62,
    white,
  )
  roofDeck(b, w, d, h)
}

function teachingCourt(b, p, groundSide) {
  // Rotate the principal front across the short side of the mapped footprint.
  const court = b.at(0, 0, groundSide ? Math.PI / 2 : -Math.PI / 2)
  const w = p.d,
    d = p.w,
    h = p.h
  const sideW = w * 0.235,
    towerW = w * 0.125
  const rearD = d * 0.31,
    sideL = d - rearD
  const rear = court.at(0, -(d - rearD) / 2)
  wing(rear, w, rearD, h, { floors: 4 })
  for (const sign of [-1, 1]) {
    const wingPos = court.at(sign * (w - sideW) * 0.5, rearD / 2)
    wing(wingPos, sideW, sideL, h, { floors: 4, blank: [2] })
    photovoltaics(wingPos, sideW * 0.73, sideL * 0.68, h + 0.93)
    const tx = sign * (w * 0.5 - sideW - towerW * 0.43)
    const loc = court.at(tx, d * 0.5 - 3.2)
    stairTower(loc, towerW, 7.7, h + 0.55, 4)
    photovoltaics(rear.at(sign * w * 0.29, 0), w * 0.29, rearD * 0.62, h + 0.92)
  }
  const front = court.at(0, d * 0.5 - 4.2),
    innerW = w - 2 * sideW + 0.35
  // Recessed entry wall behind a two-storey loggia and galleries above.
  front.box(0, h * 0.49, -2.0, innerW, h * 0.98, 3.8, white)
  for (let i = 0; i < 4; i++)
    ribbon(front, innerW * 0.88, h * (0.12 + i * 0.245), h * 0.115, 1.42)
  for (const i of [1, 2, 3]) {
    front.box(0, (h * i) / 4, 1.5, innerW + 0.45, 0.38, 3.4, white)
    front.box(0, (h * i) / 4 + 0.16, 3.16, innerW + 0.5, 0.1, 0.12, '#7b9eae')
    if (i > 1) front.box(0, (h * i) / 4 + 0.58, 3.12, innerW, 0.83, 0.3, stucco)
  }
  for (const x of [-0.37, -0.12, 0.12, 0.37])
    front.box(innerW * x, h * 0.123, 2.68, 0.47, h * 0.246, 0.52, '#dadbd4')
  roofDeck(front, innerW, 7.6, h)
  steps(front.at(0, 3.2), innerW * 0.82, 0.36)
  court.box(0, 0.21, -d * 0.03, w - 2 * sideW, 0.14, d * 0.31, '#bfb7a7')
}

function galleryBlock(b, p) {
  const { w, d, h } = p
  const bodyW = w - 4.8,
    bodyD = d - 4.8,
    floors = 4
  const back = b.at(0, -0.3)
  back.box(0, h * 0.49, 0, bodyW, h * 0.98, bodyD, white)
  for (let side = 0; side < 4; side++) {
    const span = side % 2 ? bodyD : bodyW,
      face = elevation(back, bodyW, bodyD, side)
    for (let level = 0; level < floors; level++) {
      const floor = h / floors,
        y = level * floor
      ribbon(face, span - 0.85, y + floor * 0.54, floor * 0.53, 2.25)
      face.box(0, y + 0.22, 1.0, span + 4.35, 0.38, 2.7, white)
      face.box(0, y + 0.43, 2.29, span + 4.2, 0.14, 0.13, '#72919a')
      if (level > 0) {
        face.box(0, y + 0.92, 2.17, span + 4.2, 0.78, 0.25, '#d5d8ce')
        face.box(0, y + 1.46, 2.17, span + 4.18, 0.11, 0.18, '#7d8988')
      }
    }
    const n = Math.max(2, Math.round(span / 4.3))
    for (let j = 0; j <= n; j++)
      face.box((j / n - 0.5) * span, h * 0.5, 2.03, 0.37, h, 0.41, '#dbddd7')
  }
  roofDeck(b, w, d, h)
  const courtW = w * 0.42,
    courtD = d * 0.37
  b.box(0, h + 0.28, 0, courtW, 0.1, courtD, '#929592')
  for (const s of [-1, 1]) {
    b.box(0, h + 0.76, (s * courtD) / 2, courtW, 1.04, 0.46, white)
    b.box((s * courtW) / 2, h + 0.76, 0, 0.46, 1.04, courtD, white)
  }
  stairHead(b.at(w * 0.32, -d * 0.23), 5.3, 5, h + 0.34)
}

function blockN(b, p) {
  // The labeled aerial shows a lavender-grey wing with a tall window grid,
  // paired stepped towers and a parapet punctuated by narrow dark slots.
  const { w, d, h } = p
  const floors = 6,
    rise = h / floors,
    bodyH = h - 1.6
  const lavender = '#d8cbd4',
    pier = '#d9d6d3',
    recess = '#596772'
  wing(b, w, d, bodyH, { floors, wall: lavender, blank: [0, 2] })
  for (const side of [0, 2]) {
    const front = elevation(b, w, d, side)
    const width = w * 0.75,
      bays = 12,
      spacing = width / bays
    for (let i = 0; i <= bays; i++)
      front.box(
        (i - bays * 0.5) * spacing,
        bodyH * 0.5,
        0,
        0.37,
        bodyH,
        0.82,
        pier,
      )
    for (let level = 0; level < floors; level++) {
      const y = ((level + 0.53) * bodyH) / floors
      for (let i = 0; i < bays; i++) {
        const x = (i + 0.5 - bays / 2) * spacing
        front.box(x, y, 0.085, spacing * 0.65, rise * 0.62, 0.13, recess)
        front.part(
          'pointedOpening',
          x,
          y,
          0.18,
          spacing * 0.73,
          rise * 0.73,
          0.22,
          lavender,
        )
        for (const dx of [-0.17, 0.17])
          front.box(x + dx, y, 0.29, 0.052, rise * 0.45, 0.06, pier)
        front.box(x, y + rise * 0.055, 0.28, spacing * 0.56, 0.075, 0.07, pier)
      }
    }
  }
  for (const side of [-1, 1]) {
    const tower = b.at(side * (w * 0.5 - 3.5), d * 0.19)
    wing(tower, 7.4, d * 0.64, h + 1, { floors, wall: lavender, blank: [0] })
    const face = tower.at(0, d * 0.32)
    for (let level = 0; level < floors; level++)
      ribbon(face, 4.9, (level + 0.66) * rise, 1.22, 2.35, '#c0bec0')
    stairHead(tower, 5.1, d * 0.27, h + 1.1)
    for (let i = 0; i < 14; i++)
      b.box(
        side * w * 0.14 + (i - 6.5) * 1.16,
        bodyH + 0.43,
        d / 2 + 0.23,
        0.23,
        0.4,
        0.06,
        '#887581',
      )
  }
}

function clinicalBlock(b, p) {
  const { w, d, h } = p
  const hospital = p.id === 'hospital',
    mainDepth = hospital ? d * 0.74 : d * 0.67
  const base = b.at(0, -(d - mainDepth) / 2),
    floors = Math.max(4, Math.round(h / 4.15))
  const wall = hospital ? '#e1d5ba' : '#e3d6b8',
    fascia = '#9a806c'
  wing(base, w, mainDepth, h, { floors, wall, blank: [0] })
  const annexW = w * (hospital ? 0.72 : 0.75),
    annexD = d - mainDepth
  const annex = b.at(hospital ? w * 0.09 : 0, d / 2 - annexD / 2)
  wing(annex, annexW, annexD, h - 1.15, { floors, wall, blank: [2] })
  for (let i = 1; i <= floors; i++) {
    const y = (i * h) / floors
    base.box(0, y - 0.24, 0, w + 1.68, 0.61, mainDepth + 1.55, fascia)
    base.box(0, y + 0.1, 0, w + 1.8, 0.16, mainDepth + 1.64, '#c5b2a0')
    annex.box(
      0,
      (i * (h - 1.15)) / floors - 0.24,
      0,
      annexW + 1.38,
      0.59,
      annexD + 1.2,
      fascia,
    )
  }
  const core = b.at(-w * 0.29, -d * 0.3)
  core.box(0, h + 1.63, 0, w * 0.19, 3.25, d * 0.22, '#d5cab7')
  roofDeck(core, w * 0.19, d * 0.22, h + 3.25, '#d3c9b8')
  for (let i = 0; i < 3; i++) {
    const unit = b.at(w * 0.24 + i * 2.8, -d * 0.23)
    unit.box(0, h + 1.06, 0, 2.46, 1.52, 3.25, '#bcc1b5')
    for (const z of [-0.74, 0.74])
      unit.cylinder(0, h + 1.87, z, 1.2, 0.13, 1.2, '#808985')
  }
  const entry = b.at(w * 0.1, d / 2)
  entry.box(0, 4.09, 2.5, w * 0.19, 0.48, 5.3, '#b39981')
  for (const s of [-1, 1])
    entry.box(s * w * 0.085, 2, 4.9, 0.57, 4, 0.57, '#bbb7a9')
  steps(entry, w * 0.13, 0.49)
  if (hospital) {
    // Rooftop sign frame from the field panorama. Its exact roof bay is modeled.
    const signZ = d * 0.24 - 1
    for (const x of [-27, -16, -5, 6, 17, 28])
      b.box(x, h + 1.53, signZ, 0.13, 3.04, 0.13, '#859298')
    for (const y of [h + 1.28, h + 2.61])
      b.box(0, y, signZ, 57.2, 0.11, 0.12, '#859298')
  }
}

export function landmarkBuilding(kit, p) {
  const b = basis(kit.part, p.x, p.z)
  switch (p.id) {
    case 'block-b':
      blockB(b, p)
      break
    case 'block-d':
      teachingCourt(b, p, false)
      break
    case 'block-e':
      teachingCourt(b, p, true)
      break
    case 'block-n':
      blockN(b, p)
      break
    case 'library':
      library(b, p, kit)
      break
    case 'block-f':
      galleryBlock(b, p)
      break
    case 'medical':
    case 'hospital':
      clinicalBlock(b, p)
      break
    default:
      return false
  }
  return true
}
