import { campusPaths } from './campus-site.js'
import { gazebo } from './site-details.js'
import { placeById, routingGraph } from './places.js'
import { blockALayout } from './teaching-layouts.js'

// Campus spots from the December 2026 on-site photographs and phone videos
// (references/onsite: photos 01-06, videos WA0018-WA0022). World metres. Each spot
// keeps a frame: an origin, a yaw and local (u, v) metres, as in campus-amenities.js.

const frame = (k, x, z, yaw) => {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v]
  return {
    at,
    box(u, y, v, w, h, d, color, turn = 0, pitch = 0, roll = 0) {
      const [px, pz] = at(u, v)
      k.part('box', px, y, pz, w, h, d, color, yaw + turn, pitch, roll)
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

// A frame along one segment of a mapped path: +u runs from point i to i+1 and +v
// is the segment's right-hand side seen from above (west of a north-south path).
function alongPath(name, i) {
  const path = campusPaths.find((p) => p.name === name)
  const [ax, az] = path.points[i], [bx, bz] = path.points[i + 1]
  const length = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / length, uz = (bz - az) / length
  return { x: ax, z: az, yaw: Math.atan2(-uz, ux), length, width: path.width }
}

const toWorld = ({ x, z, yaw }, u, v) =>
  [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v]

// ---------------------------------------------------------------------------
// Ground Food Court (video WA0021, 16 s; placed by the site owner on the model,
// December 2026): one row of small shops under green awnings outside the north-west
// end of the steel truss hall on University Ground, the "metal cover" whose blue
// INTEGRAL UNIVERSITY letters show at the end of the lane in the video. The shops
// stand on the south-west side of the ground's perimeter walk, facing it across a
// paver strip, with Y-posts and barbed wire over their backs. Canopy gazebos with
// red plastic chairs stand between the hall and the row, a white utility room
// closes the far end and a no-parking sign stands at the walk. A red SWAD NATION
// board reads "Shop No. 2, Ground Food Court, Integral University"; steel and red
// counters, roll-down shutters on the closed units, green and blue bins, banded trees.
// u runs north-west along the walk from its corner past the hall; v < 0 is south-west.
export const foodCourt = (() => {
  const f = alongPath('Ground perimeter', 5)
  return {
    ...f,
    plaza: { u0: 137.6, u1: 164.5, v0: -2.2, v1: -8.0 },
    shops: { u0: 138.6, unit: 3.3, count: 6, front: -8.0, depth: 2.6, roof: 2.9 },
    // Units counted from the hall end: Swad Nation, Fooster beside it, and the
    // shuttered unit.
    swad: 2, fooster: 3, shut: [4],
    utility: { u0: 158.4, u1: 161.8 },
    wall: { u0: 138.4, u1: 162.0, v: -10.85, height: 2.5 },
    // The three seating gazebos from beside Block E (site owner, December 2026),
    // now in front of Swad Nation and Fooster.
    gazebos: [[143.4, -4.4], [148.4, -4.4], [153.4, -4.4]],
    tables: [[140.0, -5.8], [157.0, -5.8]],
    bins: [[141.9, -6.9, '#2f9a49'], [155.6, -6.9, '#2f5fc4'], [159.4, -6.9, '#2f9a49']],
    trees: [[138.4, -6.6]],
    sign: [163.4, -2.6],
  }
})()

function plasticChair(f, u, v, turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn)
  for (const e of [-0.19, 0.19]) f.box(u + c * e, 0.22, v - s * e, 0.05, 0.44, 0.44, '#d4282c', turn)
  f.box(u, 0.46, v, 0.46, 0.05, 0.46, '#d4282c', turn)
  f.box(u - s * 0.22, 0.75, v - c * 0.22, 0.44, 0.55, 0.05, '#d4282c', turn)
}
function plasticTable(f, u, v) {
  f.box(u, 0.72, v, 1.0, 0.05, 0.8, '#d0292d')
  for (const e of [-0.42, 0.42]) f.box(u + e, 0.36, v, 0.06, 0.68, 0.66, '#b82327')
  for (const [du, dv, t] of [[0, 0.72, 0], [0, -0.72, Math.PI], [0.72, 0, -Math.PI / 2], [-0.72, 0, Math.PI / 2]])
    plasticChair(f, u + du, v + dv, t)
}
function paintedTree(f, u, v, h = 7) {
  f.cylinder(u, h * 0.32, v, 0.42, h * 0.64, 0.42, '#6b5a46')
  for (const [y, c] of [[0.35, '#efe9dc'], [0.75, '#c43a32'], [1.15, '#efe9dc'], [1.55, '#c43a32']])
    f.cylinder(u, y, v, 0.47, 0.4, 0.47, c)
  f.part('crown', u + 0.6, h * 0.86, v, h * 0.62, h * 0.32, h * 0.56, '#4f7a3e')
  f.part('crown', u - 0.9, h * 0.78, v + 0.7, h * 0.5, h * 0.26, h * 0.48, '#5e8a47')
  f.part('crown', u, h * 1.0, v - 0.6, h * 0.42, h * 0.22, h * 0.4, '#6a9550')
}

function buildFoodCourt(k) {
  const fc = foodCourt, f = frame(k, fc.x, fc.z, fc.yaw)
  const { plaza, shops, wall } = fc
  k.layer('terrain')
  const pu = (plaza.u0 + plaza.u1) / 2, pv = (plaza.v0 + plaza.v1) / 2
  f.box(pu, 0.08, pv, plaza.u1 - plaza.u0, 0.14, Math.abs(plaza.v1 - plaza.v0), '#b0675a')
  for (let u = plaza.u0 + 1.5; u < plaza.u1; u += 3)
    f.box(u, 0.155, pv, 1.4, 0.01, Math.abs(plaza.v1 - plaza.v0) - 0.3, '#9a7b74')
  k.layer('buildings')
  // Boundary wall with Y-arm posts and barbed wire.
  const wu = (wall.u0 + wall.u1) / 2, wl = wall.u1 - wall.u0
  f.box(wu, wall.height / 2, wall.v, wl, wall.height, 0.3, '#e6e2d6')
  f.box(wu, wall.height + 0.05, wall.v, wl + 0.1, 0.1, 0.4, '#cfcabd')
  for (let u = wall.u0 + 0.5; u <= wall.u1; u += 2.5) {
    f.box(u, wall.height + 0.45, wall.v, 0.06, 0.8, 0.06, '#4d4f4f')
    for (const side of [-1, 1]) f.box(u, wall.height + 1.05, wall.v + side * 0.2, 0.05, 0.6, 0.05, '#4d4f4f', 0, side * 0.6)
  }
  for (const side of [-1, 1]) for (const y of [0.95, 1.2, 1.42])
    f.box(wu, wall.height + y, wall.v + side * (y - 0.75) * 0.6, wl, 0.02, 0.02, '#5b5d5c')
  f.box(wu, wall.height + 1.05, wall.v, wl, 0.32, 0.32, '#8c8f8e')
  // Shop units: back wall, party walls, roof, green awning and counter or shutter.
  const back = shops.front - shops.depth
  for (let i = 0; i < shops.count; i++) {
    const u = shops.u0 + (i + 0.5) * shops.unit, open = !fc.shut.includes(i)
    f.box(u, shops.roof / 2, back + 0.12, shops.unit, shops.roof, 0.24, '#d9d4c3')
    f.box(shops.u0 + i * shops.unit, shops.roof / 2, shops.front - shops.depth / 2, 0.18, shops.roof, shops.depth, '#e4e1d7')
    f.box(u, shops.roof + 0.08, shops.front - shops.depth / 2, shops.unit + 0.1, 0.16, shops.depth + 0.2, '#5d7f74')
    f.box(u, shops.roof - 0.2, shops.front + 0.55, shops.unit + 0.05, 0.06, 1.3, '#3f8a6a', 0, -0.32)
    f.box(u, shops.roof - 0.42, shops.front + 1.18, shops.unit + 0.05, 0.3, 0.05, '#2f7356')
    if (open) {
      const steel = i % 2 === 0
      f.box(u, 0.5, shops.front - 0.3, shops.unit - 0.4, 1.0, 0.6, steel ? '#b9bdb8' : '#b8322f')
      f.box(u, 1.03, shops.front - 0.3, shops.unit - 0.3, 0.06, 0.7, '#d8dbd6')
      f.box(u - 0.6, 1.25, shops.front - 0.3, 0.9, 0.38, 0.5, '#e6e7e1')
      f.box(u + 0.7, 1.2, shops.front - 0.35, 0.5, 0.3, 0.4, '#e8c06a')
      f.box(u, 1.15, back + 0.6, shops.unit - 0.6, 1.1, 0.6, '#7d8481')
    } else {
      f.box(u, (shops.roof - 0.3) / 2, shops.front - 0.08, shops.unit - 0.25, shops.roof - 0.3, 0.06, '#8d9596')
      for (let y = 0.3; y < shops.roof - 0.3; y += 0.22) f.box(u, y, shops.front - 0.04, shops.unit - 0.25, 0.02, 0.02, '#727a7b')
    }
  }
  f.box(shops.u0 + shops.count * shops.unit, shops.roof / 2, shops.front - shops.depth / 2, 0.18, shops.roof, shops.depth, '#e4e1d7')
  // White utility room with a blue band at the gate end of the row.
  const ut = fc.utility, um = (ut.u0 + ut.u1) / 2, uw = ut.u1 - ut.u0, ud = shops.depth + 0.4, uv = back + ud / 2
  f.box(um, 1.5, uv, uw, 3.0, ud, '#efeee8')
  f.box(um, 3.05, uv, uw + 0.1, 0.25, ud + 0.1, '#2f6fc0')
  f.box(um, 1.05, back + ud + 0.02, 0.95, 2.1, 0.04, '#6d6a62')
  // Swad Nation menu board above its awning (lettering in campus-signs.js).
  const su = shops.u0 + (fc.swad + 0.5) * shops.unit
  f.box(su, shops.roof + 0.95, shops.front - 0.15, 3.0, 1.5, 0.08, '#c8232a')
  for (const s of [-1, 1]) f.box(su + s * 1.2, shops.roof + 0.4, shops.front - 0.3, 0.06, 1.0, 0.06, '#4d4f4f')
  // Fooster cafe board on the next unit (lettering in campus-signs.js).
  const fu = shops.u0 + (fc.fooster + 0.5) * shops.unit
  f.box(fu, shops.roof + 0.75, shops.front - 0.15, 2.9, 1.1, 0.08, '#2b2b2b')
  f.box(fu, shops.roof + 0.24, shops.front - 0.13, 2.9, 0.08, 0.06, '#f0a12a')
  for (const s of [-1, 1]) f.box(fu + s * 1.2, shops.roof + 0.35, shops.front - 0.3, 0.06, 0.8, 0.06, '#4d4f4f')
  k.layer('furniture')
  for (const [u, v] of fc.gazebos) gazebo(k, ...f.at(u, v), fc.yaw)
  for (const [u, v] of fc.tables) plasticTable(f, u, v)
  for (const [u, v, color] of fc.bins) {
    f.box(u, 0.42, v, 0.5, 0.84, 0.5, color)
    f.box(u, 0.88, v, 0.56, 0.1, 0.56, color)
  }
  for (const [u, v] of fc.trees) paintedTree(f, u, v, 7.5)
  // No-parking sign at the walk.
  const [nu, nv] = fc.sign
  f.cylinder(nu, 1.3, nv, 0.07, 2.6, 0.07, '#5a5c5c')
  f.part('cylinder', nu, 2.55, nv, 0.62, 0.04, 0.62, '#d2262b', 0, Math.PI / 2)
  f.part('cylinder', nu, 2.55, nv + 0.01, 0.48, 0.04, 0.48, '#f4f4f0', 0, Math.PI / 2)
}

// ---------------------------------------------------------------------------
// Gate 1 parking (photographs 03 and 06, video WA0018): just inside Gate 1, on the
// north side of the Main avenue past the directory sign, cars park under tall shade
// trees with red and white banded trunks. A raised island with a blue and white
// striped kerb separates the lot from the avenue; motorbikes stand in a row under a
// green sheet shed at the back. Extent and bay count are interpreted.
// u runs along the avenue from Gate 1; v < 0 is the north side.
export const gateOneParking = (() => {
  const f = alongPath('Main avenue', 0)
  return {
    ...f,
    lot: { u0: 36, u1: 74, v0: -6.9, v1: -26 },
    island: { u0: 35, u1: 74.5, v0: -4.4, v1: -6.6, gap: [50.5, 56.5] },
    rows: [{ v: -9.6, turn: Math.PI }, { v: -18.7, turn: 0 }],
    shed: { u0: 40, u1: 70, v0: -22.4, v1: -25.6, height: 2.6 },
    trees: [38.5, 45, 59, 65.5, 72],
  }
})()

/** World positions and yaws of the parked cars and motorbikes (see actors.js). */
export function gateOneParkingSlots() {
  const p = gateOneParking, cars = [], bikes = []
  for (const [r, { v, turn }] of p.rows.entries()) {
    for (let u = p.lot.u0 + 2, i = 0; u < p.lot.u1 - 1.5; u += 2.7, i++) {
      if (r === 0 && u > p.island.gap[0] - 2 && u < p.island.gap[1] + 1) continue
      if ((i * 7 + r * 3) % 5 === 2) continue
      cars.push({ position: toWorld(p, u, v), yaw: p.yaw + turn })
    }
  }
  for (let u = p.shed.u0 + 0.6, i = 0; u < p.shed.u1 - 0.4; u += 0.95, i++) {
    if (i % 9 === 4) continue
    bikes.push({ position: toWorld(p, u, (p.shed.v0 + p.shed.v1) / 2), yaw: p.yaw + Math.PI / 2 + 0.3 })
  }
  return { cars, bikes }
}

function stripedKerb(f, u0, v0, u1, v1) {
  const len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(len / 0.55))
  const turn = Math.atan2(v1 - v0, u1 - u0) // angle in the frame, from +u toward +v
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    f.box(u0 + (u1 - u0) * t, 0.2, v0 + (v1 - v0) * t, len / n - 0.03, 0.4, 0.34, i % 2 ? '#f0f1ec' : '#3f7fb8', -turn)
  }
}

function buildGateOneParking(k) {
  const p = gateOneParking, f = frame(k, p.x, p.z, p.yaw)
  const { lot, island, shed } = p
  k.layer('terrain')
  f.box((lot.u0 + lot.u1) / 2, 0.08, (lot.v0 + lot.v1) / 2, lot.u1 - lot.u0, 0.15, Math.abs(lot.v1 - lot.v0), '#a1867c')
  for (let u = lot.u0 + 1.3; u < lot.u1; u += 2.6)
    f.box(u, 0.16, (lot.v0 + lot.v1) / 2, 1.2, 0.01, Math.abs(lot.v1 - lot.v0) - 0.4, '#937a71')
  // Island: soil and planting between striped kerbs, open at the lot entrance.
  for (const [a, b] of [[island.u0, island.gap[0]], [island.gap[1], island.u1]]) {
    f.box((a + b) / 2, 0.14, (island.v0 + island.v1) / 2, b - a, 0.24, Math.abs(island.v1 - island.v0), '#7a6a52')
    stripedKerb(f, a, island.v0, b, island.v0)
    stripedKerb(f, a, island.v1, b, island.v1)
    stripedKerb(f, a, island.v0, a, island.v1)
    stripedKerb(f, b, island.v0, b, island.v1)
  }
  k.layer('buildings')
  // Motorbike shed: steel posts and a green corrugated roof.
  const su = (shed.u0 + shed.u1) / 2, sv = (shed.v0 + shed.v1) / 2, sl = shed.u1 - shed.u0
  for (let u = shed.u0; u <= shed.u1 + 0.01; u += 5) for (const v of [shed.v0, shed.v1])
    f.box(u, shed.height / 2, v, 0.1, shed.height, 0.1, '#4f5652')
  f.box(su, shed.height + 0.12, sv, sl + 0.6, 0.08, Math.abs(shed.v1 - shed.v0) + 0.8, '#4f8a5b', 0, 0, 0.08)
  for (let u = shed.u0; u <= shed.u1; u += 0.5) f.box(u, shed.height + 0.17, sv, 0.04, 0.03, Math.abs(shed.v1 - shed.v0) + 0.8, '#3f7449', 0, 0, 0.08)
  k.layer('trees')
  const iv = (island.v0 + island.v1) / 2
  for (const u of p.trees) paintedTree(f, u, iv, 9.5)
  k.layer('furniture')
  for (const u of [42, 62]) {
    f.cylinder(u, 3.2, iv, 0.14, 6.4, 0.14, '#6f7672')
    f.box(u, 6.35, iv - 0.5, 0.12, 0.12, 1.0, '#6f7672')
    f.box(u, 6.28, iv - 1.0, 0.36, 0.16, 0.56, '#59665b')
    const [lx, lz] = toWorld(p, u, iv - 1.0)
    k.light?.(lx, 6.15, lz, 'street')
  }
  // Campus map board at the island's avenue end (photograph 03).
  f.box(island.u0 + 1.4, 1.25, iv, 0.08, 2.5, 0.08, '#3d3f40')
  f.box(island.u0 + 2.6, 1.25, iv, 0.08, 2.5, 0.08, '#3d3f40')
  f.box(island.u0 + 2.0, 1.5, iv + 0.06, 1.4, 1.8, 0.06, '#f2f2ec')
  f.box(island.u0 + 2.0, 1.5, iv + 0.1, 1.2, 1.4, 0.01, '#a7c98f')
}

// ---------------------------------------------------------------------------
// Fountain (videos WA0019, WA0020): a white three-tier fountain in a round
// pale-blue basin. The site owner places it on the lawn before Block B, between
// the front wing and the walk from Yuba Coffee (December 2026); it stood on the
// Campus Lawn before. Block B local metres.
export const lawnFountain = { lx: 44, lz: 31, basin: 2.5 }

export function lawnFountainAt() {
  const b = placeById.get('block-b'), c = Math.cos(b.rotation), s = Math.sin(b.rotation)
  return [b.x + c * lawnFountain.lx + s * lawnFountain.lz, b.z - s * lawnFountain.lx + c * lawnFountain.lz]
}

function buildLawnFountain(k) {
  const [x, z] = lawnFountainAt(), r = lawnFountain.basin
  k.layer('furniture')
  k.part('round', x, 0.3, z, r * 2 + 0.5, 0.36, r * 2 + 0.5, '#5aa6c9')
  k.part('round', x, 0.43, z, r * 2 - 0.3, 0.12, r * 2 - 0.3, '#8fcde0')
  k.part('round', x, 0.52, z, r * 2 + 0.55, 0.08, r * 2 + 0.55, '#f1f0ea')
  k.cylinder(x, 0.95, z, 0.5, 1.1, 0.5, '#f1efe7')
  k.part('round', x, 1.55, z, 2.0, 0.18, 2.0, '#f1efe7')
  k.cylinder(x, 2.0, z, 0.32, 0.8, 0.32, '#f1efe7')
  k.part('round', x, 2.45, z, 1.2, 0.14, 1.2, '#f1efe7')
  k.cylinder(x, 2.8, z, 0.2, 0.6, 0.2, '#f1efe7')
  k.part('round', x, 3.12, z, 0.6, 0.1, 0.6, '#f1efe7')
  k.part('dome', x, 3.18, z, 0.32, 0.3, 0.32, '#f1efe7')
}

// ---------------------------------------------------------------------------
// Administration court (photograph 04): red and grey pavers with yellow lane lines
// between the Administration Block's west face and Block A (Scholarship Cell), up
// to the annex with the ADMINISTRATIVE BLOCK fascia. Cars park along both sides and
// terracotta pots of marigolds line the Administration Block. Admin-local metres.
export const adminCourt = {
  z0: -31, z1: 1.2, x1: -10.35, pots: { x: -10.85, z0: -23, z1: -7.4, step: 0.95 },
}

// Block A's +x face in admin-local x at admin-local z (the two blocks are not parallel).
function blockAFaceX(admin, z) {
  const { center: [ax, az], size: [w], yaw: ay } = blockALayout
  const [p0, p1] = [-27, 27].map((lz) => {
    const [wx, wz] = toWorld({ x: ax, z: az, yaw: ay }, w / 2, lz)
    const c = Math.cos(admin.rotation), s = Math.sin(admin.rotation), dx = wx - admin.x, dz = wz - admin.z
    return [c * dx - s * dz, s * dx + c * dz]
  })
  return p0[0] + (p1[0] - p0[0]) * (z - p0[1]) / (p1[1] - p0[1])
}

export function adminCourtSlots(admin) {
  const c = [], frameA = { x: admin.x, z: admin.z, yaw: admin.rotation }
  // The walk to Block A's door runs up the court; nothing parks across it.
  const walk = routingGraph.edges.filter(e => e.name === 'Block A court' || e.name === 'Block A approach')
  const onWalk = ([x, z]) => walk.some(({ a, b }) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
    // Half a car's length (cars park nose-in across it) plus room to walk past.
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 2.2 + 0.4
  })
  const park = slot => { if (!onWalk(slot.position)) c.push(slot) }
  // Nose-in along the Administration Block clear of the ramp; along Block A only
  // where the court is wide enough for a second row.
  for (let z = -23, i = 0; z < adminCourt.z1 - 4.5; z += 2.8, i++) {
    if (z < -7.8 && i % 3 !== 1) park({ position: toWorld(frameA, adminCourt.x1 - 3.6, z), yaw: admin.rotation + Math.PI / 2 })
    const faceX = blockAFaceX(admin, z)
    if (faceX < -23 && i % 2 === 0) park({ position: toWorld(frameA, faceX + 3.0, z), yaw: admin.rotation - Math.PI / 2 })
  }
  return c
}

function buildAdminCourt(k, admin) {
  const f = frame(k, admin.x, admin.z, admin.rotation)
  const { z0, z1, x1, pots } = adminCourt
  k.layer('terrain')
  for (let z = z0; z < z1; z += 1.5) {
    // North of Block A's end the court widens toward the avenue side.
    const zm = Math.min(z + 0.75, z1 - 0.01), xa = zm < -24.2 ? -21 : blockAFaceX(admin, zm) + 0.55
    f.box((xa + x1) / 2, 0.07, zm, x1 - xa, 0.13, 1.52, ((z - z0) / 1.5) % 2 < 1 ? '#a6685c' : '#9a8f87')
  }
  for (const t of [0.36, 0.66]) {
    const za = -23, zb = z1 - 1
    const xa = x1 + (blockAFaceX(admin, za) - x1) * t, xb = x1 + (blockAFaceX(admin, zb) - x1) * t
    const len = Math.hypot(xb - xa, zb - za)
    f.box((xa + xb) / 2, 0.145, (za + zb) / 2, 0.12, 0.01, len, '#e2b43c', Math.atan2(xb - xa, zb - za))
  }
  k.layer('furniture')
  for (let z = pots.z0; z <= pots.z1; z += pots.step) {
    f.cylinder(pots.x, 0.24, z, 0.42, 0.42, 0.42, '#b9502f')
    f.part('crown', pots.x, 0.56, z, 0.5, 0.36, 0.5, (z * 7) % 2 > 1 ? '#e88b1e' : '#d9a21f')
  }
}

// ---------------------------------------------------------------------------
/** Where generated trees, benches and lamps would collide with these spots. */
export function onsiteZones(places) {
  const inFrame = (fr, u, v, [u0, u1], [v0, v1], r) => {
    const dx = u - fr.x, dz = v - fr.z, c = Math.cos(fr.yaw), s = Math.sin(fr.yaw)
    const lu = c * dx - s * dz, lv = s * dx + c * dz
    return lu > Math.min(u0, u1) - r && lu < Math.max(u0, u1) + r && lv > Math.min(v0, v1) - r && lv < Math.max(v0, v1) + r
  }
  const fountain = lawnFountainAt()
  const admin = places.find((p) => p.id === 'admin-block')
  const fc = foodCourt, gp = gateOneParking
  return (x, z, r = 0) =>
    inFrame(fc, x, z, [fc.plaza.u0, fc.plaza.u1], [fc.plaza.v0, fc.wall.v - 0.5], 1 + r) ||
    inFrame(gp, x, z, [gp.island.u0, gp.lot.u1], [gp.island.v0 + 0.3, gp.lot.v1], 1 + r) ||
    Math.hypot(x - fountain[0], z - fountain[1]) < lawnFountain.basin + 1.6 + r ||
    (admin && inFrame({ x: admin.x, z: admin.z, yaw: admin.rotation }, x, z, [-26, adminCourt.x1], [adminCourt.z0 - 4, adminCourt.z1], r))
}

/** Builds the food court, the Gate 1 parking, the lawn fountain and the admin court. */
export function buildOnsiteSpots(k, places) {
  buildFoodCourt(k)
  buildGateOneParking(k)
  buildLawnFountain(k)
  const admin = places.find((p) => p.id === 'admin-block')
  if (admin) buildAdminCourt(k, admin)
}
