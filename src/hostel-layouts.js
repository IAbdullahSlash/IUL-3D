// Residential and sports buildings outside the academic core, in building-local
// metres (+x along each building's long frontage, +z out of its main elevation).
//
// Positions and outlines are measured from Esri World Imagery and named from
// Overture Maps places (release 2026-11-18). The domed silhouettes, round corner
// towers, blue bands and diamond tiles follow the Commons hostel photographs
// (Iumanager, CC BY 3.0). Storey counts are estimated from those photographs.

const wing = (x, z, w, d, floors) => ({ x, z, w, d, floors })

// South-east domed complex. The imagery shows a near-square courtyard plan whose
// sides follow the campus grid, with a ribbed dome over the central hall.
export const boysHostelSouth = {
  center: [457, 0], yaw: -0.49, size: [82, 94, 22], floors: 4,
  wings: [
    wing(0, 41, 82, 12, 4), wing(0, -41, 82, 12, 4),
    wing(-35, 0, 12, 70, 4), wing(35, 0, 12, 70, 4),
    wing(0, 14, 12, 42, 3),
  ],
  towers: [[-41, 47], [41, 47], [-41, -47], [41, -47], [-11, 48.5], [11, 48.5], [-41, 0], [41, 0]],
  dome: { x: 0, z: -4, r: 9.2 },
  entrance: [0, 47],
}

// North-east domed complex, partly beyond the imagery crop; its plan is simplified.
export const boysHostelNorth = {
  center: [503, -88], yaw: -0.49, size: [74, 60, 21], floors: 4,
  wings: [
    wing(0, 24, 74, 12, 4), wing(-31, -6, 12, 48, 4), wing(31, -6, 12, 48, 4),
    wing(0, -24, 50, 12, 3), wing(0, -12, 14, 24, 3),
  ],
  towers: [[-37, 30], [37, 30], [-37, -30], [37, -30], [-9, 31.5], [9, 31.5]],
  dome: { x: 0, z: -2, r: 8.4 },
  entrance: [0, 30],
}

// Overture place "Integral University Boys Hostel Hall 4" marks this plain block.
export const boysHall4 = {
  center: [526, 34], yaw: -0.49, size: [48, 30, 14], floors: 4,
  wings: [wing(0, 9, 48, 12, 4), wing(-18, -6, 12, 18, 4)],
  towers: [],
  entrance: [6, 15],
}

// "Integral University Girls Hostel": parallel finger wings closed by a south range,
// with semicircular stair towers stepping down the courtyard faces.
export const girlsHostel = {
  center: [319, -209], yaw: -0.35, size: [89, 102, 18], floors: 5,
  wings: [
    wing(0, 44.5, 89, 13, 5),
    wing(-38, -6, 13, 88, 5), wing(-12.5, -6, 13, 88, 5),
    wing(12.5, -10, 13, 80, 5), wing(38, -14, 13, 72, 5),
    wing(-12, -45, 52, 12, 5),
  ],
  stairs: [[-25.2, -26], [0, -18], [25.2, -30], [-25.2, 14], [25.2, 12]],
  towers: [],
  entrance: [0, 51],
}

// "Integral Girls Old Hostel" follows Overture footprint a0e2ad9d.
export const girlsOldHostel = {
  center: [240, -85], yaw: -0.476, size: [42, 46.7, 11.8], floors: 3,
  wings: [
    wing(0, 17.3, 42, 12, 3), wing(0, -17.3, 42, 12, 3),
    wing(-15, 0, 12, 23, 3), wing(15, 0, 12, 23, 3),
  ],
  towers: [[-21, 23.4], [21, 23.4]],
  entrance: [0, 23.4],
}

// Long white barrel-roofed hall on Overture footprint c484a915. The imagery shows a
// continuous membrane roof; its use is not documented in the sources consulted.
export const barrelHall = {
  center: [221.5, -140.3], yaw: -0.431, size: [30, 63.1, 10],
  ribs: 11, eaves: 3.2,
}
