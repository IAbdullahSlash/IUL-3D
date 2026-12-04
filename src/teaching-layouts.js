// Model dimensions in metres. Block A follows the axis of its mapped ring. Its
// mapped 7.6 m roof is raised to the three storeys and parapet in the December
// 2026 on-site photograph of the Scholarship Cell (references/onsite).
export const blockALayout = {
  center: [-221, 10.35], size: [14, 54.1, 11.4], yaw: -0.7658,
  // Its own ground-floor door on the court side (+x), under the SCHOLARSHIP CELL
  // board; building-local z. Block A and the Administration Block have separate
  // entrances (site owner, December 2026).
  door: { lz: -12, width: 2.4 },
}

// Block E's +Z side faces the ground. Its opposite elevation faces Block D.
export const blockELayout = {
  w: 41.6, d: 73.6, deck: 20.85, yaw: Math.PI / 2, front: 36.8,
  court: { w: 18.6, d: 27.8, z: -3.1 },
  tower: { x: 11.72, z: 34, w: 6.2, d: 6.65, h: 22.4 },
  landings: [3.85, 8.04, 12.23, 16.42],
  entrance: [39.05, 0],
}
export const blockEWings = [
  { x: -15.05, z: -3.5, w: 11.5, d: 66.6 },
  { x: 15.05, z: -3.5, w: 11.5, d: 66.6 },
  { x: 0, z: -26.9, w: 18.6, d: 19.8 },
  { x: 0, z: 20.35, w: 18.6, d: 19.1 },
  { x: -17.81, z: 33.3, w: 5.98, d: 7 },
  { x: 17.81, z: 33.3, w: 5.98, d: 7 },
  { x: 0, z: 33.3, w: 17.24, d: 7 },
]
export const blockEArrays = [
  ...[-14.6, 14.6].flatMap(x => [-19.7, -14.2, -8.7, -3.2, 2.3, 7.8, 13.3, 18.8, 24.3].map(z => [x, z, 8.2])),
  ...[-4.6, 4.6].flatMap(x => [-27.5, -22.1, 18.9, 24.4, 30.2].map(z => [x, z, 7.7])),
]
export const blockERoofRooms = [[-16.4, -31.3, 7.5, 7.2], [16.4, -30.9, 7.5, 7.2], [0, -33.2, 6.1, 5.5]]

export const blockFLayout = {
  w: 77.2, d: 39.4, deck: 22.8,
  court: { w: 34.2, d: 15.8, z: -1.4 },
  entrance: [0.4, 22.0],
}
export const blockFArrays = Array.from({ length: 11 }, (_, i) => [(i - 5) * 5.1, -15.8])
export const blockFRoofRooms = [[-26, 11.4, 6.6, 5.2], [19.2, 12.5, 6.1, 5.1], [33.4, -9.7, 5.6, 4.1]]

// The 2024 prospectus identifies Medical Academic Block N behind the library.
// The mapped ring and North Drive entrance are interpreted from the alignment.
export const blockNLayout = {
  w: 57.2, d: 26.0, deck: 29.15, floor: 3.6, levels: 8,
  tower: { x: 25.25, z: 5.3, w: 8.4, d: 17.1, h: 32.45 },
  rooms: [[-12.7, -6.0, 7.8, 5.6], [12.6, -6.0, 8.2, 5.6]],
  entrance: [0, -15.35],
  vestibule: { w: 6.7, depth: 7.2, head: 3.58 },
}

export function courtWings(w, d, { w: openingW, d: openingD, z }) {
  const side = (w - openingW) / 2
  const front = d / 2 - (z + openingD / 2)
  const back = d / 2 + z - openingD / 2
  return [
    { x: -(w - side) / 2, z: 0, w: side, d },
    { x: (w - side) / 2, z: 0, w: side, d },
    { x: 0, z: -d / 2 + back / 2, w: openingW, d: back },
    { x: 0, z: d / 2 - front / 2, w: openingW, d: front },
  ]
}
