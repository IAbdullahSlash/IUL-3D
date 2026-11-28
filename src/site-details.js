// Street furniture and sports markings that recur across the campus photographs.
// Commons photo set by Iumanager (CC BY 3.0) shows blue-and-white striped curbs on
// every drive and walk, banded red and grey paving, twin-arm street lights and
// painted tree bases. Court positions are measured from Esri World Imagery and are
// expressed in University Ground local metres (+x along the ground's long axis).

const curbBlue = '#3f7fb8'
const curbWhite = '#eef0ea'

function pointLineDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = dx * dx + dz * dz
  const t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len)) : 0
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)
}

/**
 * Painted curb blocks along both edges of every modeled campus drive and walk.
 * Blocks are skipped where they would cross another path, a junction or a building.
 */
export function stripedCurbs(k, segments, blocked = () => false) {
  k.layer('terrain')
  const block = 1.05
  for (const s of segments) {
    if (s.kind === 'external') continue
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz)
    if (len < 3) continue
    const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
    const count = Math.floor(len / block)
    for (const side of [-1, 1]) {
      const off = s.half + 0.16
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) * block + (len - count * block) / 2
        const x = s.a[0] + ux * t - uz * side * off, z = s.a[1] + uz * t + ux * side * off
        if (segments.some(o => o !== s && o.kind !== 'context' && pointLineDist(x, z, o.a, o.b) < o.half + 0.25)) continue
        if (blocked(x, z)) continue
        k.box(x, s.top + 0.12, z, 0.3, 0.3, block - 0.04, i % 2 ? curbWhite : curbBlue, yaw)
      }
    }
  }
}

/** Alternating red and grey interlocking-paver bands across a walk. */
export function pavedBands(k, a, b, width, top) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  if (len < 2) return
  const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
  const pitch = 1.6
  for (let t = pitch * 0.5; t < len - 0.4; t += pitch * 2) {
    const run = Math.min(pitch, len - t)
    k.box(a[0] + ux * (t + run / 2), top + 0.006, a[1] + uz * (t + run / 2), width - 0.1, 0.014, run, '#b4685c', yaw)
  }
}

/** Twin-arm sodium street light, arms perpendicular to the road it serves. */
export function twinLamp(k, x, z, yaw = 0) {
  k.layer('furniture')
  const pole = '#7c837d', c = Math.cos(yaw), s = Math.sin(yaw)
  k.cylinder(x, 0.42, z, 0.5, 0.84, 0.5, '#a3a69a')
  k.cylinder(x, 4.3, z, 0.2, 8.6, 0.2, pole)
  for (const side of [-1, 1]) {
    const ox = c * side, oz = -s * side
    k.box(x + ox * 0.75, 8.78, z + oz * 0.75, 1.5, 0.09, 0.09, pole, yaw, 0, side * 0.18)
    k.box(x + ox * 1.55, 8.86, z + oz * 1.55, 0.72, 0.2, 0.34, '#5d6762', yaw)
    k.box(x + ox * 1.55, 8.74, z + oz * 1.55, 0.6, 0.06, 0.26, '#efe5bf', yaw)
  }
}

/** White-and-red painted ring at the base of an avenue tree. */
export function paintedTrunk(k, x, z, radius) {
  k.layer('trees')
  k.cylinder(x, 0.5, z, radius * 2.3, 1.0, radius * 2.3, '#eeebe1')
  k.cylinder(x, 1.08, z, radius * 2.32, 0.18, radius * 2.32, '#b24a3d')
}

function goal(k, x, z, yaw) {
  const white = '#f1f0e8', c = Math.cos(yaw), s = Math.sin(yaw)
  for (const side of [-1, 1]) k.cylinder(x + c * side * 3.66, 1.22, z - s * side * 3.66, 0.12, 2.44, 0.12, white)
  k.box(x, 2.44, z, 7.44, 0.12, 0.12, white, yaw)
  // Net frame drops back to the ground behind the line.
  const bx = x + s * 1.5, bz = z + c * 1.5
  for (const side of [-1, 1]) k.box(bx + c * side * 3.66, 1.25, bz - s * side * 3.66, 0.06, 2.5, 3.0, '#d9d9d0', yaw, -0.52)
}

function volleyballNet(k, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  for (const side of [-1, 1]) k.cylinder(x + c * side * 5.2, 1.3, z - s * side * 5.2, 0.12, 2.6, 0.12, '#d7d7cc')
  k.box(x, 2.25, z, 10.2, 0.9, 0.015, '#8d9496', yaw)
  k.box(x, 2.68, z, 10.2, 0.07, 0.05, '#f1f0e8', yaw)
}

function courtLines(k, x, z, w, d, y, color = '#f2efe4') {
  const t = 0.08
  k.box(x, y, z - d / 2, w, 0.012, t, color)
  k.box(x, y, z + d / 2, w, 0.012, t, color)
  k.box(x - w / 2, y, z, t, 0.012, d, color)
  k.box(x + w / 2, y, z, t, 0.012, d, color)
}

function basketballCourt(k, x, z) {
  const y = 0.22
  k.box(x, y - 0.05, z, 32, 0.1, 19, '#b3523f')
  k.box(x, y, z, 28, 0.02, 15, '#c4653f')
  courtLines(k, x, z, 28, 15, y + 0.012)
  k.box(x, y + 0.012, z, 0.08, 0.012, 15, '#f2efe4')
  k.part('round', x, y + 0.006, z, 3.6, 0.012, 3.6, '#e4c35d')
  for (const end of [-1, 1]) {
    const ex = x + end * 11.2
    // Painted keys read as yellow D-shapes in the aerial.
    k.box(ex + end * 0.4, y + 0.008, z, 5.8, 0.014, 4.9, '#e4c35d')
    k.part('round', ex - end * 2.5, y + 0.007, z, 3.6, 0.014, 3.6, '#e4c35d')
    const post = x + end * 14.9
    k.cylinder(post, 1.6, z, 0.18, 3.2, 0.18, '#3d4950')
    k.box(post - end * 0.6, 3.05, z, 1.2, 0.12, 0.12, '#3d4950')
    k.box(x + end * 13.85, 3.3, z, 0.06, 1.05, 1.8, '#f3f3ee')
    k.part('round', x + end * 13.5, 3.05, z, 0.46, 0.04, 0.46, '#d0582f')
  }
}

function tennisPair(k, x, z) {
  const y = 0.22
  k.box(x, y - 0.05, z, 33, 0.1, 34, '#b5574a')
  for (const row of [-1, 1]) {
    const cz = z + row * 8.4
    k.box(x, y, cz, 23.8, 0.02, 11, '#355f98')
    courtLines(k, x, cz, 23.8, 11, y + 0.012)
    courtLines(k, x, cz, 12.8, 8.2, y + 0.012)
    k.box(x, y + 0.012, cz, 12.8, 0.012, 0.08, '#f2efe4')
    for (const side of [-1, 1]) k.cylinder(x, 0.75, cz + side * 5.95, 0.1, 1.07, 0.1, '#30383c')
    k.box(x, 0.68, cz, 0.04, 0.88, 11.9, '#3a4044')
    k.box(x, 1.13, cz, 0.06, 0.06, 11.9, '#f3f2ea')
  }
  // Chain-link enclosure posts around the pair.
  for (const [w, d] of [[33, 0], [0, 34]]) for (const side of [-1, 1]) {
    const n = Math.round((w || d) / 4.2)
    for (let i = 0; i <= n; i++) {
      const px = w ? x - w / 2 + i * w / n : x + side * 16.5
      const pz = d ? z - d / 2 + i * d / n : z + side * 17
      k.cylinder(px, 1.8, pz, 0.08, 3.6, 0.08, '#56605c')
    }
    for (const y of [0.9, 2.2, 3.55]) {
      if (w) k.box(x, y, z + side * 17, w, 0.05, 0.05, '#7d8984')
      else k.box(x + side * 16.5, y, z, 0.05, 0.05, d, '#7d8984')
    }
  }
}

/** Courts, goals and the cricket strip on University Ground, in its local frame. */
export function groundSports(k, p) {
  const at = (lx, lz) => [p.x + lx, p.z + lz]
  k.layer('terrain')
  // Worn practice patches on the north side of the ground in the aerial.
  const [ax, az] = at(44, -46), [bx, bz] = at(50, -18)
  k.box(ax, 0.115, az, 26, 0.03, 40, '#b8ab83')
  k.box(bx, 0.112, bz, 22, 0.03, 18, '#bfb18a')
  basketballCourt(k, ...at(55, 6))
  tennisPair(k, ...at(59, 50))
  k.layer('furniture')
  goal(k, ...at(-6, -52), 0)
  goal(k, ...at(-6, 20), Math.PI)
  volleyballNet(k, ...at(-44, -58), 0)
}

/**
 * Campus boundary wall: a white plastered base, a panel with blue rectangular
 * insets and capped piers, as in the Commons hostel and campus photographs.
 * `line` is a polyline; bays that `blocked(x, z)` rejects are left open.
 */
export function boundaryWall(k, line, blocked = () => false) {
  const bay = 3.6
  for (let j = 1; j < line.length; j++) {
    const a = line[j - 1], b = line[j]
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
    if (len < bay) continue
    const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
    const count = Math.floor(len / bay)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) * bay + (len - count * bay) / 2
      const x = a[0] + ux * t, z = a[1] + uz * t
      if (blocked(x, z) || blocked(x - ux * bay / 2, z - uz * bay / 2) || blocked(x + ux * bay / 2, z + uz * bay / 2)) continue
      k.layer('furniture')
      k.box(x, 0.55, z, 0.32, 1.1, bay, '#efede6', yaw)
      k.box(x, 1.12, z, 0.38, 0.06, bay, '#3f7fb8', yaw)
      k.box(x, 1.55, z, 0.22, 0.8, bay - 0.45, '#efede6', yaw)
      for (const s of [-1, 0, 1]) k.box(x + ux * s * 0.95, 1.55, z + uz * s * 0.95, 0.26, 0.42, 0.62, '#3f7fb8', yaw)
      k.box(x, 2.0, z, 0.3, 0.1, bay - 0.4, '#e2e0d8', yaw)
      const px = x - ux * bay / 2, pz = z - uz * bay / 2
      k.box(px, 1.1, pz, 0.48, 2.2, 0.48, '#f2f0ea', yaw)
      k.box(px, 2.27, pz, 0.6, 0.14, 0.6, '#3f7fb8', yaw)
    }
  }
}

// Angled parking on the hospital side of the drive along the ground's north edge,
// as in the Commons view west from IIMS&R (Gen View-5). Offsets are from the
// Ground perimeter centerline; the bay is paved in banded red and grey blocks.
export const hospitalSideParking = { a: [140.5, 14], b: [197.2, 42.7], offset: 4.6, width: 5.4 }

export function parkingBayLine({ a, b, offset } = hospitalSideParking) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  const nx = dz / len, nz = -dx / len
  return [[a[0] + nx * offset, a[1] + nz * offset], [b[0] + nx * offset, b[1] + nz * offset]]
}
