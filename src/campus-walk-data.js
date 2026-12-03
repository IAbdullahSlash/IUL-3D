import { places, paths } from './places.js'
import { approachFrame } from './campus-npcs.js'

// Landmark zones for Walk mode's "where am I" label. Each named place gets a
// rotated rectangle around its footprint, widened to take in its forecourt;
// small spots win over the buildings that contain them, buildings over open
// grounds, and the campus drives fill the gaps between them. Margins and
// priorities are authored; footprints come from places.js.
const byKind = {
  spot: { priority: 4, margin: 3 },
  gate: { priority: 3, margin: 9 },
  ground: { priority: 1, margin: 2 },
  garden: { priority: 1, margin: 1.5 },
  parking: { priority: 1.5, margin: 2 },
}
const building = { priority: 2, margin: 8 }

// Short labels where a place's full name carries a second part for the directory.
const labels = {
  library: 'Central Library',
  hospital: 'Integral Hospital',
  'gate-3': 'Gate 3',
  'examination-cell': 'Examination Cell',
  medical: 'Medical Block',
}

const drives = [
  { path: 'Main avenue', label: 'Main Avenue', width: 15 },
  { path: 'North drive', label: 'North Drive', width: 12 },
  { path: 'Medical drive', label: 'Medical Drive', width: 12 },
  { path: 'Hostel road', label: 'Hostel Road', width: 12 },
  { path: 'South approach', label: 'South Approach', width: 12 },
  { path: 'Hall road', label: 'Hall Road', width: 11 },
]

export const landmarkZones = [
  ...places.map((place) => {
    const { priority, margin } = byKind[place.kind] ?? building
    return {
      id: place.id, label: labels[place.id] ?? place.name, priority, kind: 'rect',
      x: place.x, z: place.z, rotation: place.rotation || 0,
      hw: place.w / 2 + margin, hd: place.d / 2 + margin,
    }
  }),
  // Some modeled entrances stand well off a footprint's box (Block A, Block B), so
  // each place also names the ground around its entrance.
  ...places.filter((place) => place.entrance).map((place) => {
    const { priority } = byKind[place.kind] ?? building
    const [x, z] = place.entrance
    return {
      id: `${place.id}:entrance`, label: labels[place.id] ?? place.name, priority, kind: 'rect',
      x, z, rotation: place.rotation || 0, hw: 12, hd: 12,
    }
  }),
  // On the Campus Lawn itself (its benches included), the lawn names the spot
  // rather than the Administration Block forecourt that overlaps its west edge.
  // Inset 4 m from the east and west edges, and held only 1 m beyond them, so the
  // Admin entrance (about 1.6 m outside) keeps its label even coming off the lawn.
  ...places.filter((place) => place.id === 'garden').map((place) => ({
    id: 'garden:lawn', label: 'Campus Lawn', priority: 2.5, kind: 'rect', exitMargin: 1,
    x: place.x, z: place.z, rotation: place.rotation || 0, hw: place.w / 2 - 4, hd: place.d / 2,
  })),
  ...drives.flatMap(({ path, label, width }) => {
    const points = paths.find((p) => p.name === path)?.points
    return points ? [{ id: `drive:${path}`, label, priority: 0, kind: 'corridor', points, halfWidth: width / 2 }] : []
  }),
]

// Indoor areas take the label of the room the walker is in (see walkInteriorAt).
export const interiorLabels = {
  auditorium: 'Central Auditorium',
  'examination-cell': 'Examination Cell',
  library: 'Central Library',
  'opd-atrium': 'OPD Building',
  'opd-lobby': 'OPD Building',
}

// Ambience beds (see walk-audio.js): lawns quieten traffic and bring birdsong;
// Kursi Road carries furthest, the campus drives less.
const rect = (place) => ({ x: place.x, z: place.z, rotation: place.rotation || 0, hw: place.w / 2, hd: place.d / 2 })
export const ambienceZones = {
  lawns: places.filter((place) => place.id === 'garden' || place.id === 'ground').map(rect),
  roads: paths.filter((path) => path.kind === 'external' || path.kind === 'drive').map((path) => ({
    points: path.points,
    halfWidth: path.width / 2,
    fade: path.kind === 'external' ? 45 : path.name === 'Main avenue' ? 24 : 14,
  })),
}

// Benches beside the canteen and library approach walks on the showcase route,
// opposite the spots where Kabir and Rohan stand, each facing the walk. Stops
// are measured as in campus-npcs.js; the tests check each is clear to use.
export const showcaseBenches = [
  { place: 'cafeteria', along: 6, side: -2.6 },
  { place: 'cafeteria', along: 10.5, side: -2.6 },
  { place: 'library', along: 4.1, side: -2.6 },
  { place: 'library', along: 6.2, side: -2.6 },
]

/** [x, z, yaw] for a showcase bench; yaw as landscape.js bench() takes it. */
export function benchPose({ place, along, side }) {
  const { ex, ez, dx, dz } = approachFrame(place)
  const x = ex + dx * along + dz * side, z = ez + dz * along - dx * side
  // A sitter faces toward the walk: right of the outward direction for a bench
  // on its left. bench() puts the backrest along (sin yaw, cos yaw).
  const fx = Math.sign(-side) * dz, fz = Math.sign(-side) * -dx
  return [x, z, Math.atan2(-fx, -fz)]
}
