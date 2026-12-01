export const libraryLayout = {
  w: 51.4, d: 50.4, deck: 25.8,
  bodyZ: -3.55, bodyDepth: 42.9,
  entrance: [20.6, 27.75],
  auditorium: { x: -3.5, z: 22.5, entrance: [-3.5, 27.15] },
  skylight: { x: 0, z: -3.55, w: 26.4, d: 22.9, rise: 2.75 },
}

export const libraryVaults = [
  { x: -16.25, z: 20.06, w: 7.9, d: 9.2, base: 27.45, rise: 2.83 },
  { x: 16.25, z: 20.06, w: 7.9, d: 9.2, base: 27.45, rise: 2.83 },
  { x: -16.25, z: -18.6, w: 7.22, d: 7.15, base: 27.0, rise: 2.68 },
  { x: 16.25, z: -18.6, w: 7.22, d: 7.15, base: 27.0, rise: 2.68 },
]
const westStairTower = libraryVaults[0]
export const examinationCell = {
  x: westStairTower.x,
  z: westStairTower.z + westStairTower.d / 2,
  entrance: [westStairTower.x, westStairTower.z + westStairTower.d / 2 + 1.65],
  depth: 3.15,
}
export const libraryArrays = [-11.4, -6.7, -2.0, 2.7, 7.4]
  .map(z => ({ x: -19.15, z, w: 10.3, d: 2.14 }))
