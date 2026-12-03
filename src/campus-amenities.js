import { campusPaths } from './campus-site.js'

// Small campus features documented in 2026 Instagram reels. World metres unless
// noted. Positions combine OSM, Esri imagery and what each reel shows around them.

// Food Le Cafe: a single-storey glazed prefab under a blue roof, with a white
// board lettered in red script over its door and red drinks panels beside it
// (@integraluniversity_up32 COaHkv_F6Nx, CLys3_jl3Yl, CMCSFt8FJu7). It takes the
// OSM fast-food building (way 1095686048, cuisine juice) on Overture footprint
// 63a72316 at the canteen's south-east corner. The door faces Block D.
export const foodLeCafe = {
  footprint: '63a72316-4239-431a-9586-8c596cd1d96f',
  x: -79.65, z: 80.7, yaw: -0.514, length: 11.5, width: 7.9, wall: 3.3, plinth: 0.4,
}

// Yuba Coffee and a blue snack kiosk stand on red paving beside a lawn, with the
// Administration Block's board across it (CjXpU8DJIbH, Cj5LCq9JFoK). The model sets
// them at the Campus Lawn's north-east corner by the avenue.
export const lawnKiosks = {
  pad: { x: -112.1, z: 23.4, yaw: 2.672, length: 8.6, width: 4.6 },
  stalls: [
    { kind: 'yuba', x: -113.7, z: 22.6, yaw: 2.672 },
    { kind: 'snacks', x: -110.5, z: 24.2, yaw: 2.672 },
  ],
}

// A white gantry lettered UNIVERSITY SPORTS ACADEMY, with athlete posters on its
// posts, spans the way onto University Ground (Ct0r4lcppt9). Ground-local metres:
// just inside the avenue's east curb at the ground's west entrance.
export const sportsGantry = { u: -76.0, v: 2.8, span: 6.6, height: 4.0 }

// A tall blue directory sign on a striped-kerb island (Cu1hHM3ptwK). The site owner
// places it on the north side of the Main avenue, about 33 m inside Gate 1, where
// the way past the red-tiled shelter toward Gate 2 begins. It faces people coming in.
export const directorySign = {
  x: -172.55, z: -27.65, yaw: -2.083,
  rows: [
    'Admissions & Accounts  ↑', 'Sports Ground  ↑', 'Block B, C, D, E, F  ↑', 'Guest House  ↑',
    'Central Auditorium  ↑', 'Lawn 1, 3  ↑', '←  Lawn 2 · Block G, H, J', '←  Administrative Block A',
    'Block T, U, V, W (West Campus)  ↓',
  ],
}

// Yellow university buses wait in a line beside Gate 3 (C37Ar8_JsOA). The model
// parks four on a paved bay along the east side of the gate road.
export const busBay = (() => {
  const road = campusPaths.find((path) => path.name === 'East gate road')
  const [b, a] = road.points
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length
  const offset = road.width / 2 + 1.65
  const point = (t, side = offset) => [a[0] + ux * t + uz * side, a[1] + uz * t - ux * side]
  return {
    start: point(8), end: point(50), width: 3.4,
    // Each bus faces the gate.
    slots: [13, 23.5, 34, 44.5].map((t) => ({ position: point(t), yaw: Math.atan2(-ux, -uz) })),
  }
})()

// Campus Lawn local metres (u along its width, +u toward the canteen; v along its
// depth, -v toward the Main avenue). A 2021 walk along the lawn's Admin side
// (CKwMRCIFArZ) passes a tank-fed drinking-water station, a notice board and blue
// hooded bins between the palm walk and the drive before the Administration Block.
export const lawnWaterPoint = { u: -27.6, v: -12 }

// A woven reed screen on bamboo posts closes the lawn's far edge across from the
// Administration Block (CbMkweDBVJl). Its run is estimated.
export const bambooScreen = { u: 27.4, v0: -14, v1: 21, height: 2.1 }

// Drives carry yellow wheeled STOP barricades, red expandable barriers and
// black-and-yellow speed humps (CMCSFt8FJu7, Cgdh98rKLhQ, CpXLKV5J4jO, DfITzedTdJB).
// Stations are metres along one segment of a mapped drive; side is the offset from
// its centreline (see busBay for the sign). Exact stations are interpreted.
function onDrive(name, segment, distance, side = 0) {
  const road = campusPaths.find((path) => path.name === name)
  const a = road.points[segment], b = road.points[segment + 1]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length
  // Surface heights match the paving levels in landscape.js.
  const top = name === 'Main avenue' ? 0.178 : 0.17
  return { x: a[0] + ux * distance + uz * side, z: a[1] + uz * distance - ux * side, yaw: Math.atan2(ux, uz), width: road.width, top }
}
// Barriers stand in the clear band between the bike lanes (0.215 of the drive's
// width from its centre) and the walkers along each edge (see actors.js).
export const trafficControls = (() => {
  const kioskEdge = -2.15, driveEdge = 1.62
  return {
    humps: [onDrive('Main avenue', 1, 24.5), onDrive('Medical drive', 3, 46), onDrive('Medical drive', 3, 82)],
    stops: [onDrive('Main avenue', 1, 27.5, kioskEdge), onDrive('Main avenue', 1, 30.4, kioskEdge)],
    expanders: [onDrive('Medical drive', 3, 58, driveEdge), onDrive('Medical drive', 3, 61.2, driveEdge)],
  }
})()

const frame = (k, x, z, yaw) => {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v]
  return {
    at,
    box(u, y, v, w, h, d, color, turn = 0, pitch = 0) {
      const [px, pz] = at(u, v)
      k.part('box', px, y, pz, w, h, d, color, yaw + turn, pitch)
    },
    part(shape, u, y, v, w, h, d, color, turn = 0, pitch = 0, roll = 0) {
      const [px, pz] = at(u, v)
      k.part(shape, px, y, pz, w, h, d, color, yaw + turn, pitch, roll)
    },
    cylinder(u, y, v, w, h, d, color) {
      const [px, pz] = at(u, v)
      k.cylinder(px, y, pz, w, h, d, color)
    },
  }
}

function insideRect(x, z, { x: cx, z: cz, yaw, length, width }, margin) {
  const dx = x - cx, dz = z - cz, c = Math.cos(yaw), s = Math.sin(yaw)
  const u = c * dx - s * dz, v = s * dx + c * dz
  return Math.abs(u) < length / 2 + margin && Math.abs(v) < width / 2 + margin
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
}

/** Places where generated trees, benches and lamps would collide with these features. */
export function amenityZones(places) {
  const ground = places.find((p) => p.id === 'ground')
  const gantry = ground && frame(null, ground.x, ground.z, ground.rotation).at(sportsGantry.u, sportsGantry.v)
  const lawn = places.find((p) => p.id === 'garden')
  const lawnAt = lawn && frame(null, lawn.x, lawn.z, lawn.rotation).at
  const water = lawnAt && lawnAt(lawnWaterPoint.u, lawnWaterPoint.v + 2)
  const screenEnds = lawnAt && [lawnAt(bambooScreen.u, bambooScreen.v0), lawnAt(bambooScreen.u, bambooScreen.v1)]
  const barriers = [...trafficControls.stops, ...trafficControls.expanders]
  return (x, z, r = 0) =>
    (water && Math.hypot(x - water[0], z - water[1]) < 4.2 + r) ||
    (screenEnds && segmentDistance(x, z, ...screenEnds) < 1.2 + r) ||
    barriers.some((b) => Math.hypot(x - b.x, z - b.z) < 1.8 + r) ||
    insideRect(x, z, lawnKiosks.pad, 1.2 + r) ||
    Math.hypot(x - directorySign.x, z - directorySign.z) < 2.6 + r ||
    (gantry && Math.hypot(x - gantry[0], z - gantry[1]) < sportsGantry.span / 2 + 1.4 + r) ||
    segmentDistance(x, z, busBay.start, busBay.end) < busBay.width / 2 + 1.6 + r
}

function buildFoodLeCafe(k) {
  const { x, z, yaw, length: L, width: W, wall, plinth } = foodLeCafe
  const f = frame(k, x, z, yaw)
  const white = '#eeeee8', glass = '#6c9a96', frameColor = '#c3cac8', roof = '#3570b0'
  k.owner('cafeteria')
  k.layer('buildings')
  f.box(0, plinth / 2, 0, L + 0.6, plinth, W + 0.6, '#d3cbbb')
  f.box(0, plinth + wall / 2, 0, L, wall, W, white)
  // Glazed bays above a white dado on every face except the door bay.
  const faces = [[0, W / 2, 0, L], [0, -W / 2, Math.PI, L], [-L / 2, 0, -Math.PI / 2, W], [L / 2, 0, Math.PI / 2, W]]
  for (const [fu, fv, turn, span] of faces) {
    const c = Math.cos(turn), s = Math.sin(turn)
    const face = (t, y, depth, w, h, color) => f.box(fu + c * t + s * depth, y, fv - s * t + c * depth, w, h, 0.05, color, turn)
    const bays = Math.round(span / 1.45), bay = (span - 0.6) / bays
    for (let i = 0; i < bays; i++) {
      const t = -span / 2 + 0.3 + (i + 0.5) * bay
      if (turn === Math.PI / 2 && Math.abs(t) < 1.5) continue
      face(t, plinth + 1.85, 0.03, bay - 0.08, 1.45, glass)
    }
    const doorBay = turn === Math.PI / 2
    for (let i = 0; i <= bays; i++) {
      const t = -span / 2 + 0.3 + i * bay
      if (!doorBay || Math.abs(t) > 0.95) face(t, plinth + 1.85, 0.05, 0.07, 1.5, frameColor)
    }
    // Rails above and below the glazing stop at the door opening.
    const runs = doorBay ? [[-span / 2 + 0.25, -0.95], [0.95, span / 2 - 0.25]] : [[-span / 2 + 0.25, span / 2 - 0.25]]
    for (const [t0, t1] of runs) for (const y of [plinth + 1.1, plinth + 2.6]) face((t0 + t1) / 2, y, 0.05, t1 - t0, 0.07, frameColor)
  }
  // Door bay facing Block D: dark doorway, red drinks panels and three steps.
  const front = L / 2
  f.box(front + 0.03, plinth + 1.15, 0, 0.06, 2.3, 1.7, '#2f3433')
  for (const side of [-1, 1]) f.box(front + 0.04, plinth + 1.45, side * 1.45, 0.05, 1.7, 0.95, '#c8242d')
  for (let i = 0; i < 3; i++) f.box(front + 0.45 + i * 0.36, (plinth - i * 0.13) / 2, 0, 0.38, plinth - i * 0.13, 2.4, '#b9b2a4')
  // Blue corrugated gable roof running along the building.
  for (const side of [-1, 1]) f.box(0, plinth + wall + 0.55, side * (W / 4 + 0.08), L + 0.9, 0.12, W / 2 + 0.55, roof, 0, side * 0.27)
  for (const end of [-1, 1]) f.box(end * (L / 2 + 0.02), plinth + wall + 0.36, 0, 0.08, 0.72, W - 0.4, roof)
  f.box(0, plinth + wall + 0.08, 0, L + 0.3, 0.16, W + 0.3, '#e7e7e1')
  // Freestanding white rules board on two legs beside the door (COaHkv_F6Nx).
  k.layer('furniture')
  const sign = { u: front + 1.9, v: -2.9 }
  for (const side of [-1, 1]) f.box(sign.u, 0.95, sign.v + side * 0.82, 0.07, 1.9, 0.07, '#22262a')
  f.box(sign.u, 1.3, sign.v, 0.08, 1.12, 1.76, '#22262a')
  f.box(sign.u + 0.045, 1.3, sign.v, 0.02, 1.02, 1.64, '#f4f3ee')
  k.owner(null)
}

export const cafeNoticeBoard = { u: foodLeCafe.length / 2 + 1.9 + 0.06, v: -2.9 }

/** Barricade frames: +u runs along the drive and +v faces across it. */
export const stopFrameYaw = (stop) => stop.yaw + Math.PI / 2

// Lifts a frame's parts onto a supporting surface.
const raised = (f, base) => ({
  at: f.at,
  box: (u, y, v, ...rest) => f.box(u, base + y, v, ...rest),
  cylinder: (u, y, v, ...rest) => f.cylinder(u, base + y, v, ...rest),
  part: (shape, u, y, v, ...rest) => f.part(shape, u, base + y, v, ...rest),
})

function buildWaterPoint(k, lawn) {
  const ground = frame(k, lawn.x, lawn.z, lawn.rotation)
  const { u, v } = lawnWaterPoint
  const green = '#2f5b3e', cream = '#e6dcc2', base = 0.16
  k.owner('garden')
  k.layer('terrain')
  // One paved apron from the site ground carries the station, board and bins.
  ground.box(u, (base - 0.19) / 2, v + 1.7, 2.0, base + 0.19, 8.4, '#b9b2a4')
  k.layer('furniture')
  const f = raised(ground, base)
  // Tap enclosure with an elevated ribbed tank on four legs; taps face the walk.
  f.box(u, 0.85, v, 1.5, 1.7, 1.05, green)
  for (const side of [-1, 1]) {
    f.box(u + 0.8, 0.95, v + side * 0.3, 0.1, 0.06, 0.06, '#c9ccc8')
    f.box(u + 0.84, 0.88, v + side * 0.3, 0.03, 0.12, 0.03, '#c9ccc8')
  }
  for (const [du, dv] of [[-0.6, -0.45], [0.6, -0.45], [-0.6, 0.45], [0.6, 0.45]]) f.box(u + du, 2.0, v + dv, 0.08, 0.9, 0.08, green)
  f.box(u, 2.5, v, 1.4, 0.08, 1.1, green)
  f.cylinder(u, 3.1, v, 1.1, 1.1, 1.1, '#3b6e47')
  for (const y of [2.8, 3.1, 3.4]) f.cylinder(u, y, v, 1.14, 0.05, 1.14, '#2c5236')
  // Supply pipe down the walk side, clear of the enclosure.
  f.box(u + 0.82, 1.65, v - 0.42, 0.07, 1.7, 0.07, cream)
  f.box(u + 0.7, 2.48, v - 0.42, 0.3, 0.07, 0.07, cream)
  // Large cream-faced notice board on two posts.
  const board = v + 3.4
  for (const side of [-1, 1]) f.box(u, 1.05, board + side * 1.05, 0.09, 2.1, 0.09, '#4b4f52')
  f.box(u, 1.55, board, 0.07, 1.2, 2.2, '#4b4f52')
  f.box(u + 0.04, 1.55, board, 0.02, 1.1, 2.08, cream)
  // Blue bins on posts with arched hoods and an open mouth toward the walk.
  for (const dv of [-1.9, 5.3]) {
    f.box(u, 0.4, v + dv, 0.07, 0.8, 0.07, '#5f6466')
    f.box(u, 0.98, v + dv, 0.48, 0.56, 0.48, '#2c63b4')
    f.part('cylinder', u, 1.26, v + dv, 0.5, 0.48, 0.5, '#1f4f95', 0, 0, Math.PI / 2)
    f.box(u + 0.245, 1.2, v + dv, 0.02, 0.2, 0.3, '#162238')
  }
  k.owner(null)
}

function buildBambooScreen(k, lawn) {
  const f = frame(k, lawn.x, lawn.z, lawn.rotation)
  const { u, v0, v1, height } = bambooScreen
  const posts = Math.round((v1 - v0) / 2.5), ground = -0.19
  k.owner('garden')
  k.layer('furniture')
  for (let i = 0; i <= posts; i++) f.cylinder(u, (ground + height + 0.15) / 2, v0 + (i / posts) * (v1 - v0), 0.09, height + 0.15 - ground, 0.09, '#cdb98a')
  // Woven brown panels with pale bamboo ties running along the screen.
  f.box(u + 0.04, (ground + 0.07 + height) / 2, (v0 + v1) / 2, 0.05, height - ground - 0.07, v1 - v0, '#80603f')
  for (let t = v0 + 0.3; t < v1; t += 0.6) f.box(u + 0.07, (ground + height) / 2, t, 0.012, height - ground - 0.2, 0.05, '#6c4f33')
  for (const y of [0.3, height / 2, height - 0.2]) f.box(u - 0.03, y, (v0 + v1) / 2, 0.06, 0.07, v1 - v0, '#c9b483')
  k.owner(null)
}

function buildTrafficControls(k) {
  k.owner(null)
  k.layer('terrain')
  // Speed humps: alternating black and yellow modules across the drive, low
  // enough for the campus bikes to roll over.
  for (const hump of trafficControls.humps) {
    const f = frame(k, hump.x, hump.z, hump.yaw)
    const count = Math.round(hump.width / 0.5)
    for (let i = 0; i < count; i++) {
      const u = -hump.width / 2 + (i + 0.5) * (hump.width / count)
      f.box(u, hump.top + 0.025, 0, hump.width / count - 0.01, 0.05, 0.5, i % 2 ? '#e9b81f' : '#262626')
    }
  }
  k.layer('furniture')
  const wheel = (f, u, v) => f.part('cylinder', u, 0.06, v, 0.12, 0.05, 0.12, '#222222', 0, 0, Math.PI / 2)
  // Yellow tubular barricades: open mesh between rails, wheeled feet and a yellow
  // disc lettered STOP (the lettering is added with the signs).
  for (const stop of trafficControls.stops) {
    const f = raised(frame(k, stop.x, stop.z, stopFrameYaw(stop)), stop.top)
    for (const side of [-1, 1]) {
      f.box(side * 1.15, 0.6, 0, 0.06, 1.12, 0.06, '#e7b21a')
      f.box(side * 1.15, 0.07, 0, 0.08, 0.06, 0.5, '#e7b21a')
      for (const end of [-1, 1]) wheel(f, side * 1.15, end * 0.21)
    }
    for (const y of [0.2, 1.14]) f.box(0, y, 0, 2.36, 0.06, 0.06, '#e7b21a')
    for (let t = -1.0; t <= 1.0; t += 0.125) f.box(t, 0.67, 0, 0.015, 0.88, 0.015, '#d6ac2a')
    for (let y = 0.3; y < 1.1; y += 0.125) f.box(0, y, 0, 2.24, 0.015, 0.015, '#d6ac2a')
    f.part('cylinder', 0, 0.68, 0, 0.62, 0.03, 0.62, '#f0c419', 0, Math.PI / 2)
  }
  // Red expandable diamond barriers along the Block J drive.
  for (const bar of trafficControls.expanders) {
    const f = raised(frame(k, bar.x, bar.z, stopFrameYaw(bar)), bar.top)
    for (const side of [-1, 1]) {
      f.box(side * 1.3, 0.62, 0, 0.08, 1.16, 0.08, '#b5262b')
      wheel(f, side * 1.3, 0)
    }
    // Crossed members, one X per 0.52 m bay between 0.2 m and 1.0 m.
    const bay = 0.52, rise = 0.8, lean = Math.atan2(rise, bay)
    for (let i = 0; i < 5; i++) for (const sign of [-1, 1])
      f.part('box', -1.04 + i * bay, 0.6, 0, Math.hypot(bay, rise), 0.05, 0.03, '#d23a35', 0, 0, sign * lean)
    for (const y of [0.18, 1.02]) f.box(0, y, 0, 2.6, 0.05, 0.05, '#b5262b')
  }
}

function buildLawnKiosks(k) {
  const pad = frame(k, lawnKiosks.pad.x, lawnKiosks.pad.z, lawnKiosks.pad.yaw)
  k.layer('terrain')
  pad.box(0, 0.05, 0, lawnKiosks.pad.length, 0.1, lawnKiosks.pad.width, '#a5524a')
  k.layer('furniture')
  for (const stall of lawnKiosks.stalls) {
    const f = frame(k, stall.x, stall.z, stall.yaw)
    const yuba = stall.kind === 'yuba'
    const body = yuba ? '#f2efe6' : '#2f6bb1'
    f.box(0, 1.25, 0, 2.5, 2.3, 1.9, body)
    if (yuba) {
      // December 2026 phone video (WA0020): orange and white bands below a wide
      // glass counter, a deep flat canopy with an orange fascia, a red Coffee Day
      // badge and a red drinks cooler beside the kiosk.
      for (const y of [0.22, 0.48, 0.74]) f.box(0, y, 0.96, 2.52, 0.13, 0.03, '#f08a24')
      f.box(0, 2.62, 0.75, 3.4, 0.1, 3.3, '#f4f1ea')
      f.box(0, 2.5, 2.42, 3.4, 0.34, 0.06, '#f08a24')
      f.box(0, 2.3, 2.42, 3.4, 0.07, 0.07, '#f4f1ea')
      for (const side of [-1, 1]) f.box(side * 1.62, 1.3, 2.32, 0.07, 2.5, 0.07, '#3c3f40')
      f.box(1.75, 0.95, 0.35, 0.7, 1.9, 0.65, '#cf2a2a')
      f.box(1.75, 1.15, 0.69, 0.55, 1.3, 0.02, '#7aa5ad')
    }
    // Serving window and counter on the front, facing the avenue.
    f.box(0, 1.5, 0.97, 2.1, 1.0, 0.03, '#7aa5ad')
    f.box(0, 0.98, 1.12, 2.4, 0.07, 0.36, yuba ? '#e7781f' : '#1f4f8c')
    f.box(0, 2.55, 0.25, 2.9, 0.12, 2.8, yuba ? '#efe8d9' : '#2b62a6')
    f.box(0, 2.25, 1.62, 2.9, 0.07, 0.5, yuba ? '#f0a12a' : '#2b62a6', 0, 0.35)
  }
}

function buildSportsGantry(k, ground) {
  const f = frame(k, ground.x, ground.z, ground.rotation)
  const { u, v, span, height } = sportsGantry
  k.owner('ground')
  k.layer('terrain')
  // Paved apron from the avenue curb onto the field.
  f.box(u - 0.3, 0.06, v, 3.8, 0.12, span - 0.4, '#a65a4b')
  k.layer('furniture')
  for (const side of [-1, 1]) {
    const pv = v + side * span / 2
    f.box(u, height / 2, pv, 0.55, height, 0.55, '#f3f3ee')
    // Athlete poster panels on both faces of each post.
    for (const face of [-1, 1]) f.box(u + face * 0.29, 1.85, pv, 0.03, 2.3, 0.46, side < 0 ? '#2f4f8f' : '#3d6d9c')
  }
  f.box(u, height + 0.45, v, 0.5, 0.9, span + 0.55, '#f6f6f1')
  k.owner(null)
}

function buildDirectorySign(k) {
  const { x, z, yaw } = directorySign
  const f = frame(k, x, z, yaw)
  k.layer('furniture')
  // Rounded island with a blue and white striped kerb.
  f.box(0, 0.09, 0, 2.6, 0.18, 1.7, '#7c9a5a')
  const ring = 18
  for (let i = 0; i < ring; i++) {
    const a = (i + 0.5) / ring * Math.PI * 2, da = Math.PI * 2 / ring
    const ru = 1.55, rv = 1.05
    const pu = Math.cos(a) * ru, pv = Math.sin(a) * rv
    const tangent = Math.atan2(-Math.sin(a) * ru, Math.cos(a) * rv)
    const len = Math.hypot(Math.sin(a) * ru, Math.cos(a) * rv) * da + 0.02
    f.box(pu, 0.14, pv, 0.24, 0.28, len, i % 2 ? '#f2f2ec' : '#2f68b5', tangent)
  }
  for (const side of [-1, 1]) f.box(side * 0.52, 1.95, -0.06, 0.12, 3.9, 0.12, '#24245f')
  f.box(0, 2.25, -0.04, 1.36, 3.3, 0.1, '#2b2b78')
  f.box(0, 3.98, -0.04, 1.42, 0.16, 0.14, '#24245f')
}

/** Builds the kiosks, gantry, directory sign, lawn fixtures and drive controls. Text boards are added by the signs. */
export function buildAmenities(k, places) {
  buildFoodLeCafe(k)
  buildLawnKiosks(k)
  const ground = places.find((p) => p.id === 'ground')
  if (ground) buildSportsGantry(k, ground)
  buildDirectorySign(k)
  const lawn = places.find((p) => p.id === 'garden')
  if (lawn) {
    buildWaterPoint(k, lawn)
    buildBambooScreen(k, lawn)
  }
  buildTrafficControls(k)
  k.layer('terrain')
  // Paved bay for the buses beside Gate 3.
  k.strip(...busBay.start, ...busBay.end, busBay.width, 0.2, '#a9a59c', 0.08)
}
