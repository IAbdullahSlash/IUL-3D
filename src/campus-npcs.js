import { paths, placeById } from './places.js'

// A small cast of fictional campus regulars for Walk mode. They are not real
// students or staff: names and roles are invented, and what they say is either
// directions or facts already in the campus directory. Each stands or walks
// between a few stops near a place.
//
// A stop is { along, side } in metres from the place's entrance: `along` runs
// out along its approach walk (negative goes inward), `side` to the right of
// that direction. { local: [u, v] } is in the place's own frame instead. The
// scene snaps every stop to clear, walkable ground before an NPC appears.
// Both of an NPC's stops lie on one level, with level ground round each and on
// the line between them: off the striped kerbs, which a stop would otherwise
// snap onto, and never one on the lawn below a kerb with the other on paving.
//
// A stop's routine can choose a particular activity in one part of the day.
// These are fictional habits. They never interrupt a conversation or an escort.
// activities weight what an NPC does on reaching a stop: wait (3–12 s),
// idle (3–8 s), read (15–45 s) or talk (15–45 s, with its partner).
// What each one says is in campus-dialogue.js. A `guide` can walk you to a
// place as well as point the way; a `companion` can walk along with you.
export const campusNpcs = [
  {
    id: 'aisha', name: 'Aisha', role: 'Student guide', seed: 41, place: 'gate', guide: true,
    // Beside the Gate 1 starting lane, within greeting distance at both stops.
    stops: [{ local: [1.7, 3.4], routine: { morning: 'wait' } }, { local: [1.09, 3.5] }],
    activities: { wait: 3, idle: 1 },
  },
  {
    id: 'rohan', name: 'Rohan', role: 'Library helper', seed: 42, place: 'library', guide: true,
    stops: [{ along: 5.1, side: -0.2 }, { along: 6.6, side: 1.95, routine: { afternoon: 'read' } }],
    activities: { wait: 2, idle: 1, read: 1 },
  },
  {
    id: 'zoya', name: 'Zoya', role: 'Student · Block D', seed: 43, place: 'block-d', partner: 'imran',
    // 9.4 m along keeps Imran clear of the parked motorbikes beside the approach.
    stops: [{ along: 9.4, side: 2.6 }],
    activities: { talk: 1 },
  },
  {
    id: 'imran', name: 'Imran', role: 'Student · Block D', seed: 44, place: 'block-d', partner: 'zoya',
    stops: [{ along: 9.4, side: 3.8 }],
    activities: { talk: 1 },
  },
  {
    id: 'kabir', name: 'Kabir', role: 'Waiting for a friend', seed: 45, place: 'cafeteria', companion: true,
    stops: [{ along: 4, side: 2.5, routine: { midday: 'wait' } }, { along: 8.5, side: 2.5 }],
    activities: { wait: 3, idle: 1 },
  },
  {
    id: 'sana', name: 'Sana', role: 'Reading on the lawn', seed: 46, place: 'garden',
    stops: [{ along: -6, side: 2 }],
    activities: { read: 1 },
  },
  {
    id: 'meera', name: 'Meera', role: 'Sports regular', seed: 47, place: 'ground', companion: true,
    stops: [{ along: 3, side: 1.8 }, { along: 3.9, side: -1.45 }],
    activities: { idle: 2, wait: 1 },
  },
  {
    id: 'farhan', name: 'Farhan', role: 'Help desk volunteer', seed: 48, place: 'opd', guide: true,
    stops: [{ along: 5.15, side: 0.55 }, { along: 6.5, side: -2 }],
    activities: { wait: 3, idle: 1 },
  },
  {
    id: 'faizan', name: 'Faizan', role: 'Senior · campus guide', seed: 49, place: 'garden', guide: true, companion: true,
    stops: [{ along: 3, side: -2.5 }, { along: 8, side: -2.5 }],
    activities: { wait: 3, idle: 1 },
  },
  {
    id: 'nandini', name: "Nandini Ma'am", role: 'Lecturer', seed: 50, place: 'block-b', guide: true,
    // On the paved apron east of the porch, not the sunken lawn beside the walk.
    stops: [{ along: 0.75, side: 3.3 }, { along: 0.6, side: 6.6 }],
    activities: { wait: 2, read: 1 },
  },
  {
    id: 'yusuf', name: 'Yusuf', role: 'Classmate', seed: 51, place: 'cafeteria', companion: true,
    stops: [{ along: 6, side: -2.5 }],
    activities: { idle: 2, wait: 1 },
  },
]

/**
 * A place's entrance and the unit direction out along its approach walk (or
 * away from the building's centre without one). Right of that direction is
 * (dz, -dx) in this frame.
 */
export function approachFrame(placeId) {
  const place = placeById.get(placeId)
  const [ex, ez] = place.entrance
  const approach = paths.find((path) => path.kind === 'walk' && path.name === `${place.shortName} approach`)
  const from = approach && approach.points.length > 1 ? approach.points.at(-2) : [2 * ex - place.x, 2 * ez - place.z]
  const dx = from[0] - ex, dz = from[1] - ez, length = Math.hypot(dx, dz) || 1
  return { ex, ez, dx: dx / length, dz: dz / length }
}

/** World [x, z] for a stop, before snapping to walkable ground. */
export function stopPoint(npc, stop) {
  const place = placeById.get(npc.place)
  if (stop.local) {
    const [u, v] = stop.local, c = Math.cos(place.rotation), s = Math.sin(place.rotation)
    return [place.x + c * u + s * v, place.z - s * u + c * v]
  }
  const { ex, ez, dx, dz } = approachFrame(npc.place)
  return [ex + dx * stop.along + dz * stop.side, ez + dz * stop.along - dx * stop.side]
}
