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
//
// activities weight what an NPC does on reaching a stop: wait (3–12 s),
// idle (3–8 s), read (15–45 s) or talk (15–45 s, with its partner).
// Option kinds: route (walking directions), about (place facts), tour.
export const campusNpcs = [
  {
    id: 'aisha', name: 'Aisha', role: 'Student guide', seed: 41, place: 'gate',
    stops: [{ local: [2.5, 12] }, { local: [-2.5, 17] }],
    activities: { wait: 3, idle: 1 },
    greeting: 'Welcome to Integral University! I show new students around. Where would you like to go?',
    options: [
      { label: 'Show me the way to the Central Library', route: 'library' },
      { label: 'Take the first-day tour', tour: true },
      { label: 'Tell me about this gate', about: 'gate' },
    ],
  },
  {
    id: 'rohan', name: 'Rohan', role: 'Library helper', seed: 42, place: 'library',
    stops: [{ along: 2.5, side: 1.6 }, { along: 6.5, side: 1.6 }],
    activities: { wait: 2, idle: 1 },
    greeting: 'Hi! This is the Central Library. Need a hand finding something?',
    options: [
      { label: 'What is in the library building?', about: 'library' },
      { label: 'Where is the Examination Cell?', route: 'examination-cell' },
      { label: 'How do I get to the canteen?', route: 'cafeteria' },
    ],
  },
  {
    id: 'zoya', name: 'Zoya', role: 'Student · Block D', seed: 43, place: 'block-d', partner: 'imran',
    stops: [{ along: 9, side: 2.6 }],
    activities: { talk: 1 },
    greeting: 'Oh, hello! We were just going over our notes before class.',
    options: [
      { label: 'What is in Block D?', about: 'block-d' },
      { label: 'Show me the way to the library', route: 'library' },
    ],
  },
  {
    id: 'imran', name: 'Imran', role: 'Student · Block D', seed: 44, place: 'block-d', partner: 'zoya',
    stops: [{ along: 9, side: 3.8 }],
    activities: { talk: 1 },
    greeting: 'Hey! Looking for a classroom? Block D is right behind us.',
    options: [
      { label: 'What is in Block D?', about: 'block-d' },
      { label: 'How do I get to the canteen?', route: 'cafeteria' },
    ],
  },
  {
    id: 'kabir', name: 'Kabir', role: 'Waiting for a friend', seed: 45, place: 'cafeteria',
    stops: [{ along: 4, side: 2.5 }, { along: 8.5, side: 2.5 }],
    activities: { wait: 3, idle: 1 },
    greeting: 'I am waiting for a friend. The Central Canteen is just here if you are hungry.',
    options: [
      { label: 'Tell me about the canteen', about: 'cafeteria' },
      { label: 'Which way is Block D?', route: 'block-d' },
    ],
  },
  {
    id: 'sana', name: 'Sana', role: 'Reading on the lawn', seed: 46, place: 'garden',
    stops: [{ along: -6, side: 2 }],
    activities: { read: 1 },
    greeting: 'Hello. The lawn is the quietest place to read between classes.',
    options: [
      { label: 'Tell me about this lawn', about: 'garden' },
      { label: 'Where is the Administration Block?', route: 'admin-block' },
    ],
  },
  {
    id: 'meera', name: 'Meera', role: 'Sports regular', seed: 47, place: 'ground',
    stops: [{ along: 3, side: 1.8 }, { along: 9, side: -1.8 }],
    activities: { idle: 2, wait: 1 },
    greeting: 'Hi! We practise here most evenings. It is a big ground.',
    options: [
      { label: 'Tell me about the ground', about: 'ground' },
      { label: 'Where is the gym?', route: 'gym' },
    ],
  },
  {
    id: 'farhan', name: 'Farhan', role: 'Help desk volunteer', seed: 48, place: 'opd',
    stops: [{ along: 3, side: 2 }, { along: 6.5, side: -2 }],
    activities: { wait: 3, idle: 1 },
    greeting: 'Hello. I help visitors find their way around the medical campus.',
    options: [
      { label: 'What is in this building?', about: 'opd' },
      { label: 'Where is the hospital entrance?', route: 'hospital' },
    ],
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
