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
        k.box(x, s.top + 0.17, z, 0.34, 0.4, block - 0.04, i % 2 ? curbWhite : curbBlue, yaw)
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

/**
 * Brick-paved avenue as in the 2026 campus reels: small mauve-grey bricks laid
 * across the avenue, read here as fine joint lines, with a darker soldier
 * course along each edge against the striped kerb.
 */
export function brickPavers(k, a, b, width, top) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  if (len < 1) return
  const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
  for (const side of [-1, 1]) {
    const off = side * (width / 2 - 0.18)
    k.box(a[0] + ux * len / 2 - uz * off, top + 0.004, a[1] + uz * len / 2 + ux * off, 0.32, 0.01, len, '#8c7772', yaw)
  }
  for (let t = 0.25; t < len - 0.1; t += 0.5)
    k.box(a[0] + ux * t, top + 0.005, a[1] + uz * t, width - 0.7, 0.008, 0.035, '#9a8680', yaw)
}

/**
 * OPD avenue paving from a 2024 campus tour: pale concrete with a grey and beige
 * checkerboard strip of large tiles along one side and red paver bands at both
 * edges against the striped kerbs.
 */
export function checkerAvenue(k, a, b, width, top) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  if (len < 2) return
  const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
  const at = (t, off) => [a[0] + ux * t - uz * off, a[1] + uz * t + ux * off]
  for (const side of [-1, 1]) {
    const [x, z] = at(len / 2, side * (width / 2 - 0.6))
    k.box(x, top + 0.004, z, 1.1, 0.01, len, '#b2655a', yaw)
  }
  // Checker strip on the +side (towards the OPD), inside the red band.
  const tile = 1.1, base = width / 2 - 1.15 - 3 * tile
  for (let t = tile / 2, i = 0; t < len - 0.2; t += tile, i++)
    for (let c = 0; c < 3; c++) {
      const [x, z] = at(t, base + (c + 0.5) * tile)
      k.box(x, top + 0.005, z, tile - 0.02, 0.01, tile - 0.02, (i + c) % 2 ? '#8f918e' : '#d8cdb3', yaw)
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
    k.light?.(x + ox * 1.55, 8.67, z + oz * 1.55, 'street')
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
    // Painted keys read as yellow D-shapes in the aerial; the reel close-up and
    // night aerial show a blue-violet panel inside each key.
    k.box(ex + end * 0.4, y + 0.008, z, 5.8, 0.014, 4.9, '#e4c35d')
    k.part('round', ex - end * 2.5, y + 0.007, z, 3.6, 0.014, 3.6, '#e4c35d')
    k.box(ex + end * 0.9, y + 0.011, z, 4.2, 0.014, 3.1, '#5161a8')
    k.part('round', ex - end * 2.2, y + 0.01, z, 2.2, 0.014, 2.2, '#5161a8')
    const post = x + end * 14.9
    k.cylinder(post, 1.6, z, 0.18, 3.2, 0.18, '#3d4950')
    k.box(post - end * 0.6, 3.05, z, 1.2, 0.12, 0.12, '#3d4950')
    k.box(x + end * 13.85, 3.3, z, 0.06, 1.05, 1.8, '#f3f3ee')
    k.part('round', x + end * 13.5, 3.05, z, 0.46, 0.04, 0.46, '#d0582f')
  }
  // Black chain-link enclosure, as in the reel close-up of the court.
  for (const [w, d] of [[32, 0], [0, 19]]) for (const side of [-1, 1]) {
    const n = Math.round((w || d) / 3.2)
    for (let i = 0; i <= n; i++) {
      const px = w ? x - w / 2 + i * w / n : x + side * 16
      const pz = d ? z - d / 2 + i * d / n : z + side * 9.5
      k.cylinder(px, 1.7, pz, 0.08, 3.4, 0.08, '#2c3230')
    }
    for (const h of [0.1, 1.7, 3.35]) {
      if (w) k.box(x, h, z + side * 9.5, w, 0.05, 0.05, '#3a413e')
      else k.box(x + side * 16, h, z, 0.05, 0.05, d, '#3a413e')
    }
  }
}

function tennisPair(k, x, z) {
  const y = 0.22
  // The night aerial shows two blue courts on a pale surround; the reel
  // close-up shows a green chain-link fence on a red kerb.
  k.box(x, y - 0.05, z, 33, 0.1, 34, '#5c9478')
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
  for (const [w, d] of [[33, 0], [0, 34]]) for (const side of [-1, 1]) {
    const n = Math.round((w || d) / 3.4)
    for (let i = 0; i <= n; i++) {
      const px = w ? x - w / 2 + i * w / n : x + side * 16.5
      const pz = d ? z - d / 2 + i * d / n : z + side * 17
      k.cylinder(px, 1.9, pz, 0.08, 3.8, 0.08, '#3f7a4d')
    }
    if (w) k.box(x, 0.32, z + side * 17, w + 0.3, 0.3, 0.22, '#c0563f')
    else k.box(x + side * 16.5, 0.32, z, 0.22, 0.3, d + 0.3, '#c0563f')
    for (const h of [0.5, 2.2, 3.75]) {
      if (w) k.box(x, h, z + side * 17, w, 0.05, 0.05, '#4b8a5a')
      else k.box(x + side * 16.5, h, z, 0.05, 0.05, d, '#4b8a5a')
    }
  }
}

/**
 * Floodlight mast: a slender pole carrying a square bank of lamps turned
 * toward `tx, tz`, as in the reel views across University Ground.
 */
function floodlightMast(k, x, z, tx, tz) {
  const yaw = Math.atan2(tx - x, tz - z), c = Math.cos(yaw), s = Math.sin(yaw)
  const grey = '#8b918d', top = 21
  k.cylinder(x, 0.4, z, 0.9, 0.8, 0.9, '#b4b2a6')
  k.cylinder(x, top / 2, z, 0.34, top, 0.34, grey)
  k.light?.(x + s * 9, top + 1.9, z + c * 9, 'flood')
  // Service platform with a rail just under the lamp bank.
  k.box(x, top - 0.2, z, 3.6, 0.12, 1.4, '#6d7470', yaw)
  k.box(x + s * 0.7, top + 0.35, z + c * 0.7, 3.6, 0.05, 0.05, grey, yaw)
  const hx = x + s * 0.25, hz = z + c * 0.25
  k.box(hx, top + 1.9, hz, 3.5, 3.0, 0.16, '#4f5653', yaw, 0.28)
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const u = (q - 1.5) * 0.82, v = (r - 1.5) * 0.7
    const lx = hx + c * u + s * (0.14 + v * 0.276), lz = hz - s * u + c * (0.14 + v * 0.276)
    const ly = top + 1.9 + v * 0.96
    k.box(lx, ly, lz, 0.62, 0.52, 0.12, '#efe9cd', yaw, 0.28)
    k.light?.(lx + s * .1, ly, lz + c * .1, 'floodLens')
  }
}

/**
 * Open-sided steel truss hall in the strip outside the south-west edge of
 * University Ground, between the field and the residential road, from 2026
 * campus reels (convocation, festival and Friday-prayer footage) and the user's
 * placement. Black lattice trusses on slender columns carry a low gabled roof
 * over pink pavers; white bands with blue INTEGRAL UNIVERSITY letters hang on
 * the gables and the field-side eave. Ground-local metres, length along x.
 */
export const trussHall = { x: 14, z: 94, length: 120, span: 22, eave: 7, rise: 2.6, bay: 6 }

/** Ground-local position of the Sports Academy games board (faces -x, away from the field). */
export const sportsBoard = { x: -79, z: 40 }

/** True when ground-local (u, v) lies within the hall footprint plus margin r. */
export function inTrussHall(u, v, r = 0) {
  const { x, z, length, span } = trussHall
  return Math.abs(u - x) < length / 2 + 1.5 + r && Math.abs(v - z) < span / 2 + 1.5 + r
}

function steelTrussHall(k, at) {
  const { x, z, length, span, eave, rise, bay } = trussHall
  const half = span / 2, steel = '#2c3034', sheet = '#dcdfdb'
  const [cx, cz] = at(x, z)
  k.layer('terrain')
  // Pinkish pavers under the hall and a forecourt at the west gable.
  // The pavers sit above the perimeter walk and service road that pass beneath.
  k.box(cx, 0.2, cz, length + 4, 0.06, span + 3, '#c08b80')
  for (let i = 0; i < Math.round((length + 4) / 1.6); i++)
    k.box(cx - (length + 4) / 2 + i * 1.6, 0.235, cz, 0.05, 0.012, span + 3, '#a8766c')
  k.layer('buildings')
  const n = Math.round(length / bay), pitch = Math.atan2(rise, half), rafter = Math.hypot(rise, half)
  for (let i = 0; i <= n; i++) {
    const px = cx - length / 2 + i * bay
    for (const sd of [-1, 1]) {
      k.box(px, 0.3, cz + sd * half, 0.8, 0.6, 0.8, '#b9b6ad')
      k.box(px, eave / 2, cz + sd * half, 0.36, eave, 0.36, steel)
      // Sloping top chords meet at the ridge.
      k.box(px, eave + rise / 2, cz + sd * half / 2, 0.18, 0.28, rafter, steel, 0, sd * pitch)
    }
    // Bottom chord with verticals and diagonals of the lattice.
    const bottom = eave - 1.1
    k.box(px, bottom, cz, 0.14, 0.16, span, steel)
    const panels = 6
    for (let j = 0; j <= panels * 2; j++) {
      const t = j / (panels * 2), zz = cz - half + t * span
      const top = eave + rise * (1 - Math.abs(zz - cz) / half)
      k.box(px, (bottom + top) / 2, zz, 0.08, top - bottom, 0.08, steel)
      if (j < panels * 2) {
        const z2 = zz + span / (panels * 2), top2 = eave + rise * (1 - Math.abs(z2 - cz) / half)
        const up = j < panels ? top2 : top, low = bottom
        const len = Math.hypot(span / (panels * 2), up - low)
        k.box(px, (up + low) / 2, (zz + z2) / 2, 0.06, 0.06, len, steel, 0, (j < panels ? -1 : 1) * Math.atan2(up - low, span / (panels * 2)))
      }
    }
  }
  // Eave beams, ridge and roof sheets.
  for (const sd of [-1, 1]) {
    k.box(cx, eave, cz + sd * half, length + 0.6, 0.45, 0.3, steel)
    k.box(cx, eave + rise / 2 + 0.2, cz + sd * half / 2, length + 1.4, 0.08, rafter + 0.8, sheet, 0, sd * pitch)
    for (let i = 1; i < 5; i++) k.box(cx, eave + rise * i / 5 + 0.15, cz + sd * half * (1 - i / 5), length + 0.6, 0.14, 0.12, steel)
  }
  k.box(cx, eave + rise + 0.2, cz, length + 1.4, 0.18, 0.4, '#b8bcb8')
  // White sign bands: both gables and the field-side eave.
  for (const sd of [-1, 1]) k.box(cx + sd * (length / 2 + 0.25), eave + 0.35, cz, 0.12, 1.15, 15, '#f5f6f2')
  k.box(cx, eave - 0.5, cz - half - 0.32, 26, 1.05, 0.12, '#f5f6f2')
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
  steelTrussHall(k, at)
  // Sports Academy board at the Block E end of the ground (2023 campus tour).
  const [sbx, sbz] = at(sportsBoard.x, sportsBoard.z)
  k.layer('furniture')
  for (const s of [-1, 1]) k.box(sbx - 0.05, 1.5, sbz + s * 1.05, 0.08, 3.0, 0.08, '#9aa09d')
  k.box(sbx, 2.0, sbz, 0.06, 1.95, 2.1, '#c9ced2')
  tennisPair(k, ...at(59, 50))
  k.layer('furniture')
  goal(k, ...at(-6, -52), 0)
  goal(k, ...at(-6, 20), Math.PI)
  volleyballNet(k, ...at(-44, -58), 0)
  // Masts stand at the corners of the ground and beside the courts, as in the
  // night aerial; their exact positions are interpreted.
  for (const [lx, lz] of [[-78, -79], [78, -79], [-78, 79], [79, 79], [79, 28]]) floodlightMast(k, ...at(lx, lz), p.x, p.z)
}

/**
 * Kursi Road boundary: white square piers on a low white plinth with dark iron
 * railings between them, as in the official aerial of the Gate 1 frontage
 * ("Aerial View of University", Integral University YouTube channel).
 * `line` is a polyline; bays that `blocked(x, z)` rejects are left open.
 */
// Near Gate 2 a 2023 campus tour (YouTube `dRlxa5ThldA`, 0:06-0:44) shows taller
// cream piers with stepped caps on a cream plinth, and white banner boards for the
// hospital and university hung on the railing's road face every few bays.
export function boundaryFence(k, line, blocked = () => false, { cream = () => false, roadward = null } = {}) {
  const bay = 3.4, iron = '#2f3b36'
  let bannerCount = 0
  const banners = [['#ffffff', '#c7262d'], ['#ffffff', '#1f3a8a'], ['#f4f1e6', '#7a3a33'], ['#ffffff', '#2f8a4c']]
  k.layer('furniture')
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
      const warm = cream(x, z)
      k.box(x, 0.32, z, 0.38, 0.64, bay, warm ? '#e4d9bf' : '#ecebe4', yaw)
      k.box(x, 0.66, z, 0.44, 0.06, bay, warm ? '#d3c6a8' : '#d9d7cf', yaw)
      for (const y of [0.95, 2.0]) k.box(x, y, z, 0.05, 0.05, bay - 0.5, iron, yaw)
      const bars = 13
      for (let n = 0; n < bars; n++) {
        const o = (n + 0.5) / bars - 0.5
        k.box(x + ux * o * (bay - 0.6), 1.38, z + uz * o * (bay - 0.6), 0.035, 1.45, 0.035, iron, yaw)
        k.box(x + ux * o * (bay - 0.6), 2.15, z + uz * o * (bay - 0.6), 0.07, 0.16, 0.07, iron, yaw, 0, Math.PI / 4)
      }
      const px = x - ux * bay / 2, pz = z - uz * bay / 2
      if (warm) {
        k.box(px, 1.35, pz, 0.62, 2.7, 0.62, '#e8dec6', yaw)
        k.box(px, 0.35, pz, 0.72, 0.7, 0.72, '#d6c9ab', yaw)
        k.box(px, 2.78, pz, 0.78, 0.16, 0.78, '#d9ccb0', yaw)
        k.box(px, 2.94, pz, 0.6, 0.16, 0.6, '#ece3cd', yaw)
        k.box(px, 3.08, pz, 0.4, 0.12, 0.4, '#d9ccb0', yaw)
        // A banner board hangs on the road face of every third bay.
        if (roadward && bannerCount++ % 3 === 1) {
          const sd = roadward(x, z, -uz, ux), [bg, ink] = banners[Math.floor(bannerCount / 3) % banners.length]
          const bx = x - uz * sd * 0.12, bz = z + ux * sd * 0.12
          k.box(bx, 1.45, bz, 0.04, 0.95, bay - 0.9, bg, yaw)
          k.box(bx - uz * sd * 0.03, 1.72, bz + ux * sd * 0.03, 0.03, 0.26, bay - 1.3, ink, yaw)
          k.box(bx - uz * sd * 0.03, 1.32, bz + ux * sd * 0.03, 0.03, 0.12, bay - 1.6, ink, yaw)
          k.box(bx - uz * sd * 0.03, 1.12, bz + ux * sd * 0.03, 0.03, 0.08, bay - 1.9, '#9aa3a8', yaw)
        }
      } else {
        k.box(px, 1.15, pz, 0.55, 2.3, 0.55, '#f3f2ec', yaw)
        k.box(px, 2.36, pz, 0.68, 0.14, 0.68, '#e3e1d9', yaw)
        k.box(px, 2.5, pz, 0.42, 0.14, 0.42, '#f3f2ec', yaw)
      }
    }
  }
}

/** Offset Kursi Road between Gate 2 and the south approach toward the campus. */
export function frontageLine(paths) {
  const road = paths.find(p => p.kind === 'external')
  if (!road) return { fence: [], walk: [], parking: [] }
  const pts = road.points.filter(([x, z]) => x >= -262 && z >= -130)
  const offset = d => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1
    // Campus lies on the south-east side of the road.
    let nx = -dz / len, nz = dx / len
    if (nx * -p[0] + nz * -p[1] < 0) { nx = -nx; nz = -nz }
    return [p[0] + nx * d, p[1] + nz * d]
  })
  const half = road.width / 2
  return { fence: offset(half + 3.4), walk: offset(half + 1.6), parking: offset(half + 1.7), cypress: offset(half + 5.3) }
}

// Overture footprint b044cbb7 inside Gate 1 carries the red-tiled open shelter
// seen in the official aerial. Its 8.9 m height is a procedural estimate.
export const gateShelterFootprint = 'b044cbb7-f584-4a30-9e03-de3080c4b6c7'

export function tiledShelter(k, ring) {
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length
  const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length
  const [a, b, c] = ring
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Math.hypot(c[0] - b[0], c[1] - b[1])
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
  const ux = Math.sin(yaw), uz = Math.cos(yaw), vx = Math.cos(yaw), vz = -Math.sin(yaw)
  k.layer('buildings')
  k.box(cx, 0.15, cz, d + 0.6, 0.3, w + 0.6, '#c5c0b2', yaw)
  for (const su of [-1, 1]) for (const sv of [-1, 0.33, -0.33, 1]) {
    const px = cx + ux * su * (w / 2 - 0.3) + vx * sv * (d / 2 - 0.3)
    const pz = cz + uz * su * (w / 2 - 0.3) + vz * sv * (d / 2 - 0.3)
    k.box(px, 1.55, pz, 0.32, 2.5, 0.32, '#efede6', yaw)
  }
  k.box(cx, 2.9, cz, d + 0.4, 0.22, w + 0.4, '#e9e6dc', yaw)
  const rise = 1.5, run = d / 2 + 0.7, pitch = Math.atan2(rise, run)
  for (const side of [-1, 1]) {
    k.box(cx + vx * side * run / 2, 3.0 + rise / 2, cz + vz * side * run / 2, Math.hypot(rise, run), 0.14, w + 1.4, side > 0 ? '#b2553f' : '#a44c39', yaw, 0, -side * pitch)
  }
  k.box(cx, 3.05 + rise, cz, 0.3, 0.16, w + 1.5, '#8f4232', yaw)
}

/** Slender columnar conifer, as in the row behind the Gate 1 railing. */
export function columnarTree(k, x, z, h) {
  k.layer('trees')
  k.cylinder(x, h * 0.12, z, 0.22, h * 0.24, 0.22, '#6d6350')
  k.part('cone', x, h * 0.55, z, h * 0.2, h * 0.85, h * 0.2, '#3f6440')
  k.part('cone', x, h * 0.72, z, h * 0.15, h * 0.55, h * 0.15, '#4b7149')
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

// Grey interlocking pavers laid in fan arcs, as on the campus walkways in the
// 2026 reels (Instagram, @integralitesx). Arcs repeat every 1.2 m across the walk.
export function fanPavers(k, a, b, width, top) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  if (len < 2) return
  const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
  // Grey scallop (fan) pavers as in the reels: one arc per cell, opening along the walk.
  const cell = 1.2, cols = Math.max(1, Math.floor(width / cell)), r = 0.52
  for (let t = cell / 2; t < len - 0.3; t += cell) {
    for (let c = 0; c < cols; c++) {
      const off = (c + 0.5 - cols / 2) * width / cols
      const cx = a[0] + ux * (t - r * 0.5) - uz * off, cz = a[1] + uz * (t - r * 0.5) + ux * off
      for (const ang of [-0.9, 0, 0.9]) {
        const along = Math.cos(ang) * r, across = Math.sin(ang) * r
        k.box(cx + ux * along - uz * across, top + 0.006, cz + uz * along + ux * across,
          0.05, 0.01, 0.48, '#8d9593', yaw + Math.PI / 2 + ang)
      }
    }
  }
}

/** Low clipped hedge behind a drive's striped curb, in runs with gaps. */
export function clippedHedges(k, segments, blocked = () => false) {
  k.layer('trees')
  for (const s of segments) {
    if (s.kind !== 'drive') continue
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz)
    if (len < 10) continue
    const ux = dx / len, uz = dz / len, yaw = Math.atan2(dx, dz)
    for (const side of [-1, 1]) {
      const off = s.half + 1.65
      for (let t = 3; t < len - 3; t += 1.5) {
        // Runs of about 18 m with 4.5 m gaps, staggered by side.
        if (((t + (side > 0 ? 9 : 0)) % 22.5) > 18) continue
        const x = s.a[0] + ux * t - uz * side * off, z = s.a[1] + uz * t + ux * side * off
        if (segments.some(o => o !== s && pointLineDist(x, z, o.a, o.b) < o.half + 1.2) || blocked(x, z)) continue
        k.box(x, 0.42, z, 0.85, 0.8, 1.55, '#4d7243', yaw)
        k.box(x, 0.84, z, 0.8, 0.06, 1.5, '#5d8350', yaw)
      }
    }
  }
}

/** Black ornamental lantern on a fluted post, as along the park walk in the reels. */
export function lantern(k, x, z) {
  k.layer('furniture')
  k.cylinder(x, 0.3, z, 0.42, 0.6, 0.42, '#2f3331')
  k.cylinder(x, 1.9, z, 0.13, 3.0, 0.13, '#2f3331')
  k.box(x, 3.45, z, 0.42, 0.55, 0.42, '#e8dfb8')
  k.light?.(x, 3.16, z, 'lantern')
  k.part('cone', x, 3.85, z, 0.62, 0.3, 0.62, '#2f3331', Math.PI / 4)
  k.cylinder(x, 4.05, z, 0.05, 0.2, 0.05, '#2f3331')
}

/** Low black iron railing between two points. */
export function ironRailing(k, a, b, crossesPath) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz)
  if (len < 1) return
  k.layer('furniture')
  const yaw = Math.atan2(dx, dz)
  const bays = Math.ceil(len / 2.5)
  const span = len / bays, ux = dx / bays, uz = dz / bays
  const color = '#2b2f2d'
  let previousBay = false
  for (let i = 0; i < bays; i++) {
    const x = a[0] + ux * i, z = a[1] + uz * i
    const mx = x + ux / 2, mz = z + uz / 2
    if (crossesPath(x, z) || crossesPath(mx, mz) || crossesPath(x + ux, z + uz)) {
      previousBay = false
      continue
    }
    for (const y of [0.25, 0.95]) k.box(mx, y, mz, 0.04, 0.04, span, color, yaw)
    if (!previousBay) k.box(x, 0.55, z, 0.07, 1.1, 0.07, color, yaw)
    k.box(x + ux, 0.55, z + uz, 0.07, 1.1, 0.07, color, yaw)
    previousBay = true
  }
}

/**
 * Canopy gazebo with a steel frame, a two-tier grey-blue roof and facing
 * benches round a table, as in the reel along the lawn beside Block E.
 */
export function gazebo(k, x, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const at = (u, v, y) => [x + c * u + s * v, y, z - s * u + c * v]
  const steel = '#3b4248', slate = '#4c6377'
  k.layer('furniture')
  for (const u of [-1.55, 1.55]) for (const v of [-1.55, 1.55]) k.cylinder(...at(u, v, 1.18), 0.08, 2.36, 0.08, steel)
  for (const side of [-1, 1]) {
    k.box(...at(0, side * 1.55, 2.34), 3.2, 0.08, 0.06, steel, yaw)
    k.box(...at(side * 1.55, 0, 2.34), 0.06, 0.08, 3.2, steel, yaw)
  }
  k.part('cone', x, 2.95, z, 4.9, 1.2, 4.9, '#71818c', yaw + Math.PI / 8)
  k.cylinder(x, 3.58, z, 0.5, 0.2, 0.5, steel)
  k.part('cone', x, 3.88, z, 1.5, 0.5, 1.5, '#677885', yaw + Math.PI / 8)
  k.box(x, 0.74, z, 1.3, 0.05, 0.8, '#5a6a72', yaw)
  k.box(x, 0.37, z, 0.12, 0.72, 0.12, steel, yaw)
  for (const side of [-1, 1]) {
    k.box(...at(0, side * 0.95, 0.45), 1.7, 0.06, 0.42, slate, yaw)
    k.box(...at(0, side * 1.22, 0.8), 1.7, 0.66, 0.05, slate, yaw)
    for (const u of [-0.8, 0.8]) k.box(...at(u, side * 1.0, 0.4), 0.05, 0.8, 0.5, steel, yaw)
  }
}
