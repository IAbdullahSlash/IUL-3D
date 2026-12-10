// Building-local metres. Positive Z faces the lawn and positive X runs toward
// the library. The map supplies the outer envelope. Interior spans, roof tiers
// and the two-storey frontage are interpreted from the two aerial photographs.
export const rearRoofHeight = 10.1
export const frontWing = { x: 5.8, z: 41.5, w: 50.4, d: 10, h: 8.15 }
export const frontEdge = frontWing.z + frontWing.d / 2
export const balconyFloor = 4.05
export const entryDoors = [-4.35, 3.1]
export const blockBEntrance = [frontWing.x + entryDoors[1], frontEdge + 1.35]
// Side door on the east face of the east wing, by Yuba Coffee and the Library walk
// (site owner, December 2026). Building-local metres: the door is centred at z on
// the x face. It is kept shut: drawn closed, with no way in and no route to it.
export const blockBSideDoor = { x: 66, z: 9.4, width: 2.4, height: 2.7 }
export const porchCars = [[frontWing.x + 17.25, frontEdge - 1.65], [frontWing.x + 22.35, frontEdge - 1.9]]

export const rearWings = [
  { x: -52, z: -7.7, w: 12, d: 48.4, h: rearRoofHeight },
  { x: 60, z: -7.7, w: 12, d: 48.4, h: rearRoofHeight },
  { x: -36.2, z: -26.65, w: 19.6, d: 10.5, h: rearRoofHeight },
  { x: 44.2, z: -26.65, w: 19.6, d: 10.5, h: rearRoofHeight },
  { x: -23.3, z: -13.15, w: 6.2, d: 37.5, h: rearRoofHeight },
  { x: 31.3, z: -13.15, w: 6.2, d: 37.5, h: rearRoofHeight },
  { x: 4, z: 11.05, w: 100, d: 10.9, h: rearRoofHeight },
  { x: -14.8, z: 26.5, w: 9.2, d: 20, h: frontWing.h },
  { x: 26.4, z: 26.5, w: 9.2, d: 20, h: frontWing.h },
]

// Each rack run starts on an exposed roof. The stagger leaves room for the
// stair pavilions and preserves the unpanelled surface of the curved terrace.
export const solarRuns = [
  { x: -52, z: -8, w: 8.8, rows: 16, h: rearRoofHeight },
  { x: 60, z: -8, w: 8.8, rows: 16, h: rearRoofHeight },
  { x: -36.4, z: -26.4, w: 16.3, rows: 3, h: rearRoofHeight },
  { x: 45.2, z: -26.4, w: 14.6, rows: 3, h: rearRoofHeight },
  { x: -26.7, z: 11.4, w: 32.4, rows: 3, h: rearRoofHeight },
  { x: 33.6, z: 11.4, w: 31.8, rows: 3, h: rearRoofHeight },
  { x: -14.8, z: 26.5, w: 7.2, rows: 7, h: frontWing.h },
  { x: 26.4, z: 26.5, w: 7.3, rows: 7, h: frontWing.h },
  { x: -11.9, z: 41.5, w: 11.7, rows: 3, h: frontWing.h },
  { x: 2.3, z: 42.9, w: 14.0, rows: 2, h: frontWing.h },
  { x: 20.1, z: 41.5, w: 18.4, rows: 3, h: frontWing.h },
]
export const panelRowSpacing = 2.5
export const panelDepth = 1.82

export const stairPavilions = [
  { x: 2, z: 37.6, w: 4.8, d: 3.4, h: frontWing.h, vents: 2 },
  { x: 10, z: 11.9, w: 5.4, d: 4.1, h: rearRoofHeight, vents: 1 },
  { x: 33.7, z: -26.6, w: 5.4, d: 3.8, h: rearRoofHeight, vents: 2 },
]
export const courtyardPalms = [
  [-7, 19.8, 9.3], [2.3, 20.8, 10.3], [12.5, 20, 9.7],
  [19.1, 23.7, 8.8], [-6.8, 30.6, 8.7], [15.9, 32.2, 9.8],
]

export const terrace = { x: 4, z: -0.1, rx: 28.8, rz: 31.8, deck: 9.05 }
// Returns join the curved roof to the straight gallery beside the lightwell.
export const terraceReturns = [-1, 1].map(side => ({
  x: terrace.x + side * 19.15, z: 2.75, w: 19.3, d: 5.7, h: terrace.deck,
}))
const fullSweep = [[0, Math.PI]]
// Three radial stair aisles interrupt the concentric tiers in the aerial.
export const aisleAngles = [0.72, Math.PI / 2, Math.PI - 0.72]
const tierSweeps = []
let start = 0
for (const angle of aisleAngles) {
  tierSweeps.push([start, angle - 0.052])
  start = angle + 0.052
}
tierSweeps.push([start, Math.PI])

// The same annular outlines drive the WebGL solids and the illustrated plan.
export const terraceBands = [
  { name: 'terraceDeck', inner: 0.33, outer: 1, bottom: 0.13, top: terrace.deck, sweeps: fullSweep, color: '#dedbd0' },
  { name: 'terraceFinish', inner: 0.33, outer: 1, bottom: terrace.deck, top: terrace.deck + 0.028, sweeps: fullSweep, color: '#eee5d4', weathered: true },
  ...Array.from({ length: 7 }, (_, i) => ({
    name: 'terraceTier' + i, inner: 0.58 + i * 0.054, outer: 0.58 + (i + 1) * 0.054,
    bottom: terrace.deck, top: terrace.deck + (i + 1) * 0.26,
    sweeps: tierSweeps, color: i % 2 ? '#e0d5c2' : '#e6dbc9', weathered: true,
  })),
  { name: 'terraceRim', inner: 0.958, outer: 1, bottom: terrace.deck, top: 10.87, sweeps: fullSweep, color: '#e4dac8', weathered: true },
  { name: 'terraceParapet', inner: 0.986, outer: 1, bottom: 10.87, top: 11.48, sweeps: fullSweep, color: '#ece9dd' },
  { name: 'terraceLightwell', inner: 0.33, outer: 0.345, bottom: terrace.deck, top: 9.66, sweeps: fullSweep, color: '#ece9dd' },
]

export function terraceArc(radius, [from, to], steps = 36) {
  const count = Math.max(1, Math.ceil(steps * (to - from) / Math.PI))
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + (to - from) * i / count
    return [terrace.x + Math.cos(angle) * radius * terrace.rx, terrace.z - Math.sin(angle) * radius * terrace.rz]
  })
}
