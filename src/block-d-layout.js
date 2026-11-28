// In these coordinates +Z faces the canteen and +X follows the façade.
// Rotate this frame 90 degrees to fit the Overture footprint for Block D.
export const blockDYaw = -Math.PI / 2
export const blockDLocal = (x, z) => [-z, x]
export const blockDDeck = 16.8
export const blockDFront = 26.8
export const blockDEntrance = blockDLocal(0, 29.45)
export const blockDPlaza = { x: -0.2, z: 31, w: 41.6, d: 10.2 }
export const blockDPlanting = [
  { x: -18.1, z: 33.8, w: 4.95, d: 4.2 },
  { x: 18.1, z: 30.4, w: 4.95, d: 5.9 },
]
export const blockDTower = { x: 11.2, z: 24.05, w: 6.2, d: 6.65, h: 18.35 }
export const blockDStairLevels = [3.05, 6.61, 10.17, 13.73]
export const blockDPortico = { w: 16.2, margin: 4.25, deck: 6.83 }
export const blockDPorticoRoof = { x: 0, z: blockDFront - 3.33, w: blockDPortico.w, d: 6.8 }
export const blockDWings = [
  {x: -15.15, z: -3.425, w: 11.7, d: 47.05},
  {x: 15.15, z: -3.425, w: 11.7, d: 47.05},
  {x: 0, z: -18.75, w: 18.6, d: 16.4},
  {x: 0, z: 14.35, w: 18.6, d: 11.5},
  {x: -17.65, z: 23.5, w: 6.7, d: 6.8},
  {x: 17.65, z: 23.5, w: 6.7, d: 6.8},
]
export const blockDArrays = [
  [-17.1, 15.3], [-12.45, 15.3], [-17.1, 9.25], [-12.45, 9.25],
  [13.1, 12.5], [17.7, 8.5], [17.7, 13.55],
  [-5.8, 19.1], [-1.0, 19.1], [3.8, 15.5],
  ...[-8.2, -2.7, 2.7, 8.2].flatMap(x => [[x, -14.05], [x, -20.2]]),
]
export const blockDArraySize = { w: 4, d: 2.1 }
export const blockDTanks = [[15.9, 24.2], [18.03, 24.2], [16.9, 10.8]]
export const blockDParkedBikes = [-14.8, -13.2, -11.6, -10, -8.4, -6.8, 8.8, 10.4, 12, 13.6]
  .map((x, i) => ({ offset: blockDLocal(x, i % 2 ? 33.9 : 33.65), yaw: blockDYaw + 0.18 + (i % 3) * 0.12 }))
