// Residential and sports buildings outside the academic core, in building-local
// metres (+x along each building's long frontage, +z out of its main elevation).
//
// Positions and outlines are measured from Esri World Imagery and named from
// Overture Maps places (release 2026-11-18). The domed silhouettes, round corner
// towers, blue bands and diamond tiles follow the Commons hostel photographs
// (Iumanager, CC BY 3.0). Storey counts are estimated from those photographs.

const wing = (x, z, w, d, floors) => ({ x, z, w, d, floors })
export const hostelPorchDepth = 4.6

// South-east domed complex. The imagery shows a near-square courtyard plan whose
// sides follow the campus grid. Reel aerials (@integralunilko_official DaNLIz_Izhn)
// show the scalloped dome on a raised tower in the wing facing the
// palm lawn between the two complexes, with arched openings stacked up its face.
export const boysHostelSouth = {
  center: [457, 0], yaw: -0.49, size: [82, 94, 22], floors: 4, solar: true,
  wings: [
    wing(0, 41, 82, 12, 4), wing(0, -41, 82, 12, 4),
    wing(-35, 0, 12, 70, 4), wing(35, 0, 12, 70, 4),
    wing(0, 14, 12, 42, 3),
  ],
  towers: [[-41, 47], [41, 47], [-41, -47], [41, -47], [-11, 48.5], [11, 48.5], [-41, 0], [41, 0]],
  dome: { x: 0, z: -41, r: 6.2, face: -1 },
  entrance: [0, 47],
}

// North-east domed complex, partly beyond the imagery crop. The reel aerials show
// a closed courtyard like its neighbour, with the domed tower over the entrance
// that faces the palm lawn.
export const boysHostelNorth = {
  center: [503, -88], yaw: -0.49, size: [74, 60, 21], floors: 4, solar: true,
  wings: [
    wing(0, 24, 74, 12, 4), wing(-31, 0, 12, 60, 4), wing(31, 0, 12, 60, 4),
    wing(0, -24, 74, 12, 4),
  ],
  towers: [[-37, 30], [37, 30], [-37, -30], [37, -30], [-9, 31.5], [9, 31.5]],
  dome: { x: 0, z: 24, r: 5.8, face: 1 },
  entrance: [0, 30],
}

// Palm lawn between the two domed complexes, crossed by paths and edged with
// clipped hedges in the reel aerials. World centre, bearing and size in metres.
export const hostelLawn = { center: [484.3, -51.2], yaw: -0.49, size: [68, 18] }

// Overture place "Integral University Boys Hostel Hall 4" marks this plain block.
export const boysHall4 = {
  center: [526, 34], yaw: -0.49, size: [48, 30, 14], floors: 4,
  wings: [wing(0, 9, 48, 12, 4), wing(-18, -6, 12, 18, 4)],
  towers: [],
  entrance: [6, 15],
}

// "Integral University Girls Hostel": parallel finger wings closed by a south range,
// with semicircular stair towers stepping down the courtyard faces. The university's
// hostel page photographs a nine-storey cream block with maroon bays.
export const girlsHostel = {
  center: [319, -209], yaw: -0.35, size: [89, 102, 30], floors: 9, style: 'girls',
  wings: [
    wing(0, 44.5, 89, 13, 9),
    wing(-38, -6, 13, 88, 9), wing(-12.5, -6, 13, 88, 9),
    wing(12.5, -10, 13, 80, 9), wing(38, -14, 13, 72, 9),
    wing(-12, -45, 52, 12, 9),
  ],
  // A graduation reel walks the east gap as a paved street, clear end to end,
  // so its two stair drums are set half into the east wing as rounded bays.
  stairs: [[-25.2, -26], [0, -18], [33.2, -30], [-25.2, 14], [33.2, 12]],
  towers: [],
  entrance: [0, 51],
  entranceLobby: { width: 4.9, depth: 4.7, head: 3.8 },
  street: { x0: 19, x1: 31.5, z0: -52, z1: 22, kerb: 1.6 },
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
  ribs: 11, eaves: 3.2, entryZ: 4, entryWidth: 2.6,
}
