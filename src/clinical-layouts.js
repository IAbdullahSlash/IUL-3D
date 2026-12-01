// Each hospital tier follows an observed step in the roofline, in local metres.
export const hospitalLayout = {
  size: [132, 59, 25.1],
  entrance: [-19.5, 33.15],
  porch: { x: -19.5, z: 29.91, w: 16.4, vestibule: { width: 8.2, head: 3.68, depth: 5.6 } },
  sign: { x: -31.8, z: 7.35, y: 24.2, w: 35.7 },
  emergency: { wallZ: 28.83, z: 30.462, y: 4.93, x: 47.3, bloodBankX: 56.95 },
  stairs: { x: 34.7, z: 25.30, w: 9.05, d: 7.05, levels: 6, rise: 4.13 },
}
export const hospitalAmbulanceBays = [[44.75, 33.55], [61.1, 33.75]]

export const hospitalWest = [
  {x: -29.4, z: -5.89, w: 43.3, d: 49.5, h: 4.28},
  {x: -29.8, z: -6.57, w: 42.4, d: 47.4, h: 4.2},
  {x: -30.5, z: -7.1, w: 39.2, d: 44.5, h: 4.2},
  {x: -31.4, z: -8.25, w: 37.5, d: 38.2, h: 4.2},
  {x: -31.8, z: -9.5, w: 35.8, d: 34.9, h: 4.92},
]
export const hospitalEast = [
  {x: 52.56, z: 0.22, w: 26.05, d: 56.45, h: 4.75},
  {x: 52.56, z: 0.6, w: 26.05, d: 55.1, h: 4.05},
  {x: 52.65, z: -0.35, w: 26.01, d: 52.45, h: 4.03},
  {x: 52.86, z: -1.4, w: 25.88, d: 48.86, h: 3.99},
  {x: 52.91, z: -3.25, w: 25.82, d: 44.7, h: 4.03},
  {x: 52.54, z: -4.4, w: 25.88, d: 41.4, h: 3.90},
]
export const hospitalConnectors = [
  {x: -57.8, z: -20.3, w: 17.9, d: 19.1, h: 8.88, levels: 2},
  {x: -10.9, z: 22.38, w: 37.8, d: 14.52, h: 12.6, levels: 3},
  {x: 3.7, z: -8.05, w: 19.4, d: 39.0, h: 16.98, levels: 4},
  {x: 34.7, z: -3.04, w: 9.46, d: 49.86, h: 24.78, levels: 6},
]
export const hospitalTower = { x: 20.3, z: 0.4, w: 19.8, d: 55.9, h: 24.8, levels: 6 }

// The medical and outpatient envelopes follow their mapped outlines and
// remotely estimated heights. Their entry positions are reconstructed.
export const medicalLayout = {
  size: [80.6, 27.9, 32.2],
  entrance: [-2.4, 15.65],
  main: {x: -0.23, z: -4.51, w: 80.46, d: 17.82, h: 29.5, levels: 8},
  wing: {x: -2.41, z: 9.2, w: 59.82, d: 9.78, h: 25.88, levels: 7},
  core: {x: 26.1, z: -5.1, w: 8.6, d: 8.7, h: 32.2},
  vestibule: { width: 4.85, head: 3.58, depth: 5.3 },
}
export const outpatientLayout = {
  size: [77.8, 38.2, 22.4],
  entrance: [-7.6, -22.15],
  front: -18.76,
  main: {x: -0.35, z: 2.15, w: 77.1, d: 33.0, h: 20.2, levels: 5},
  wing: {x: -6.0, z: -16.35, w: 60.8, d: 4.84, h: 16.26, levels: 4},
  core: {x: -26.2, z: 6.7, w: 8.0, d: 6.65, h: 22.4},
  // Round atrium under the glass dome, from a 2024 campus tour (YouTube
  // Gr7n__xX_Xs, 9:03-10:03). Building-local centre, void and gallery radii.
  atrium: {x: 2.6, z: -6.0, void: 5.2, ring: 8.2},
}

// West frontage of IIMS&R, from the official reel aerials (Instagram,
// @integralunilko_official) and Esri World Imagery. A two-storey annex with a
// rounded north end carries an octagonal pavilion. Its forecourt face has a 2x2
// grid of brick pointed panels and a white gabled canopy. West of it lies a
// red-brick forecourt with parking and a circular garden ringed by a striped curb.
// Hospital-local metres.
export const hospitalAnnex = { x: -58.5, z: -7, w: 15, d: 42, h: 8.6, capR: 7.5 }
export const hospitalPavilion = { x: -58.5, z: -14, r: 6.4 }
export const hospitalForecourt = { x0: -84, x1: -66.4, z0: -20, z1: 22 }
export const hospitalGarden = { x: -78.5, z: 8.5, r: 7 }
export const hospitalParking = [
  ...Array.from({ length: 13 }, (_, i) => ({ x: -69.3, z: -17.5 + i * 2.75, yaw: -Math.PI / 2 })),
  ...Array.from({ length: 6 }, (_, i) => ({ x: -79.5, z: -17.5 + i * 2.75, yaw: Math.PI / 2 })),
]
