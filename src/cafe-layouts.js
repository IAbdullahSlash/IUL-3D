// Where the two small campus cafés stand, for the model (campus-amenities.js
// builds them) and for search and directions (places.js makes them places). This
// module imports nothing, so places.js can use it without a cycle.

// Food Le Cafe: a single-storey glazed prefab under a blue roof, with a white
// board lettered in red script over its door and red drinks panels beside it
// (@integraluniversity_up32 COaHkv_F6Nx, CLys3_jl3Yl, CMCSFt8FJu7). It takes the
// OSM fast-food building (way 1095686048, cuisine juice) on Overture footprint
// 63a72316 at the canteen's south-east corner. The door is on its east end (+u),
// facing Block D across the paved forecourt. World metres; +u along its length.
export const foodLeCafe = {
  footprint: '63a72316-4239-431a-9586-8c596cd1d96f',
  x: -79.65, z: 80.7, yaw: -0.514, length: 11.5, width: 7.9, wall: 3.3, plinth: 0.4,
  // Where a visitor stands to go in: on the forecourt paving outside the door.
  door: { u: 11.5 / 2 + 1.6, v: 0 },
}

// Yuba Coffee (YNCC, a Coffee Day counter) wraps the south-east corner of Academic
// Block B's east wing. Block B local metres (+x toward the library, +z toward the
// lawn): `lx`, `lz` is the kiosk's centre. Kiosk-local: +u east along the wing,
// +v out from the wing; the counter faces +v onto the paved walk in front of it.
export const yubaKiosk = {
  lx: 63, lz: 18.05,
  width: 4.8, depth: 3.1, plinth: 0.3, canopy: 3.05,
  // Kiosk-local extent of the walk west along the wing, stopping at the front wing's return.
  walk: { u0: -31.5, u1: 2.7, v0: 2.35, v1: 4.9 },
  // Where a visitor stands to order: on that walk, in front of the counter.
  counter: { u: 0, v: 3.2 },
}
