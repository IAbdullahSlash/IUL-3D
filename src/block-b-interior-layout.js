import { entryDoors, frontEdge, frontWing } from './block-b-layout.js'
import { placeById } from './places.js'

/**
 * Independent metric coordinate layout for Academic Block B interior (World B).
 * Scale: 1 world unit = 1 metre (human scale).
 * Origin (0, 0, 0): center of the ground-floor central courtyard; +Z faces the
 * exterior lawn entrance wing, -Z runs north toward the elevated gallery and
 * rear parking vista, -X is west (tiered lecture hall), +X is east (stair & labs).
 */

export const INTERIOR_DIMS = {
  groundY: 0,
  floorHeight: 3.9,
  slabThickness: 0.3,
  groundClearHeight: 3.6,
  upperClearHeight: 3.8,
  lectureCeilingY: 8.4,
  parapetTopY: 8.45,
  dadoHeight: 1.25,
  doorHeight: 2.48,
  wallThickness: 0.28,
}

export const COURTYARD_BOUNDS = {
  x0: -14.0,
  x1: 14.0,
  z0: -10.0,
  z1: 10.0,
  court: {
    x0: -9.5,
    x1: 7.5,
    z0: -5.5,
    z1: 5.5,
    y: 0.015,
  },
  palms: [
    [-11.6, -7.6, 7.2],
    [-11.6, 7.6, 6.8],
    [8.9, -7.6, 7.4],
    [8.9, 7.6, 6.6],
  ],
  planters: [
    [-13.2, -9.2],
    [-5.2, -9.2],
    [5.2, -9.2],
    [13.2, -9.2],
    [-13.2, 9.2],
    [-8.2, 9.2],
    [-1.8, 9.2],
    [7.2, 9.2],
  ],
}

export const CORRIDORS = {
  south: { x0: -18.0, x1: 18.0, z0: 10.0, z1: 14.2 },
  north: { x0: -18.0, x1: 18.0, z0: -14.0, z1: -10.0 },
  west: { x0: -18.0, x1: -14.0, z0: -14.0, z1: 14.2 },
  east: { x0: 14.0, x1: 18.0, z0: -14.0, z1: 14.2 },
}

/**
 * Ground-floor Reception Area immediately inside both Academic Block B exterior doors.
 * Connects northward to the covered courtyard corridors exclusively via the Left Path
 * (west) and Right Path (east), and eastward to the Counselling Hall.
 */
export const RECEPTION_AREA = {
  x0: -18.0,
  x1: 18.0,
  z0: 14.2,
  z1: 23.2,
  y: INTERIOR_DIMS.groundY,
  leftPath: { x0: -17.8, x1: -14.2, z: 14.2 },
  rightPath: { x0: 14.2, x1: 17.8, z: 14.2 },
  desk: { x0: -3.2, x1: 2.2, z0: 16.5, z1: 17.65, height: 1.08 },
  sofas: [
    // West waiting lounge
    { id: 'west-green', color: 'green', x: -11.4, z: 17.8, w: 0.92, d: 2.4, h: 0.84, facing: 'east' },
    { id: 'west-yellow-north', color: 'yellow', x: -9.0, z: 15.6, w: 1.85, d: 0.88, h: 0.84, facing: 'south' },
    { id: 'west-yellow-south', color: 'yellow', x: -9.0, z: 20.0, w: 1.85, d: 0.88, h: 0.84, facing: 'north' },
    // East waiting lounge
    { id: 'east-yellow', color: 'yellow', x: 11.4, z: 17.8, w: 0.92, d: 2.4, h: 0.84, facing: 'west' },
    { id: 'east-green-north', color: 'green', x: 8.9, z: 15.6, w: 1.85, d: 0.88, h: 0.84, facing: 'south' },
    { id: 'east-green-south', color: 'green', x: 8.9, z: 20.0, w: 1.85, d: 0.88, h: 0.84, facing: 'north' },
  ],
  coffeeTables: [
    { x: -9.0, z: 17.8, w: 1.25, d: 0.85, h: 0.45 },
    { x: 8.9, z: 17.8, w: 1.25, d: 0.85, h: 0.45 },
  ],
}

export const COUNSELLING_PASSAGE = {
  x0: 18.0,
  x1: 22.8,
  z0: 17.8,
  z1: 21.8,
  y: INTERIOR_DIMS.groundY,
  doorZ0: 18.2,
  doorZ1: 21.4,
}

export const COUNSELLING_HALL = {
  id: 'COUNSELLING',
  title: 'Admission & Counselling Hall',
  x0: 22.8,
  x1: 33.2,
  z0: 14.5,
  z1: 24.2,
  y: INTERIOR_DIMS.groundY,
  doorZ0: 18.0,
  doorZ1: 21.6,
}

export const ELEVATED_GALLERY = {
  x0: -18.0,
  x1: 24.0,
  z0: -18.6,
  z1: -14.0,
  y: INTERIOR_DIMS.floorHeight,
  ceilingY: INTERIOR_DIMS.floorHeight + INTERIOR_DIMS.upperClearHeight,
  railingHeight: 1.08,
  columnSpacing: 4.2,
  columnRadius: 0.27,
  passages: [
    { x0: -17.4, x1: -14.6 },
    { x0: -1.4, x1: 1.4 },
    { x0: 14.6, x1: 17.4 },
  ],
}

/**
 * Right-side (east) courtyard staircase connecting Ground Floor (y = 0) to
 * Level 1 landing (y = 3.90) with a mid-landing at y = 1.95.
 */
export const COURTYARD_STAIR = {
  x0: 10.6,
  x1: 14.0,
  bottomZ: 7.5,
  midLanding: { z0: 1.56, z1: 3.36, y: 1.95 },
  topLanding: { x0: 10.6, x1: 14.0, z0: -5.0, z1: -2.28, y: 3.9 },
  lowerFlight: { zStart: 7.5, zEnd: 3.36, steps: 12, yFrom: 0, yTo: 1.95 },
  upperFlight: { zStart: 1.56, zEnd: -2.28, steps: 12, yFrom: 1.95, yTo: 3.9 },
}

/**
 * Tiered Lecture Classroom (04:18-05:02) on Level 1 west wing.
 * Independent human-scale dimensions: 14.5 m wide x 13.0 m deep.
 */
export const TIERED_CLASSROOM = {
  id: 'B117',
  label: 'B117 · Smart Lecture Hall',
  x0: -32.5,
  x1: -18.0,
  z0: -14.5,
  z1: -1.5,
  floorY: INTERIOR_DIMS.floorHeight,
  ceilingY: INTERIOR_DIMS.lectureCeilingY,
  door: { x: -18.0, z0: -4.5, z1: -2.3 },
  teachingZone: { z0: -5.2, z1: -1.5 },
  tierCount: 6,
  tierDepth: 1.55,
  tierRise: 0.24,
  tiersStartZ: -5.2,
  aisles: [
    { x0: -32.5, x1: -30.9 }, // West window aisle
    { x0: -26.0, x1: -24.5 }, // Center aisle
    { x0: -19.6, x1: -18.0 }, // East entry aisle
  ],
  benchBlocks: [
    { x0: -30.6, x1: -26.3 }, // West block (4.3 m)
    { x0: -24.2, x1: -19.9 }, // East block (4.3 m)
  ],
}

export const SECONDARY_ROOMS = {
  B017: {
    id: 'B017',
    title: 'B017 · Smart Classroom',
    category: 'Smart classroom',
    floor: 0,
    y: 0,
    x0: -27.5,
    x1: -18.0,
    z0: -1.0,
    z1: 8.5,
    door: { wall: 'east', x: -18.0, z0: 2.5, z1: 4.7 },
  },
  B008: {
    id: 'B008',
    title: 'B008 · Classroom',
    category: 'Classroom',
    floor: 0,
    y: 0,
    x0: 18.0,
    x1: 27.5,
    z0: -14.0,
    z1: -1.5,
    door: { wall: 'west', x: 18.0, z0: -7.1, z1: -4.9 },
  },
  B009: {
    id: 'B009',
    title: 'B009 · Classroom',
    category: 'Classroom',
    floor: 0,
    y: 0,
    x0: 18.0,
    x1: 27.5,
    z0: -1.5,
    z1: 8.5,
    door: { wall: 'west', x: 18.0, z0: 2.4, z1: 4.6 },
  },
  B139: {
    id: 'B139',
    title: 'B139 · CSE Lab 1 (Programming Lab)',
    category: 'Laboratory',
    floor: 1,
    y: INTERIOR_DIMS.floorHeight,
    x0: 18.0,
    x1: 27.5,
    z0: -14.0,
    z1: -0.5,
    door: { wall: 'west', x: 18.0, z0: -7.2, z1: -5.0 },
  },
  B115: {
    id: 'B115',
    title: 'B115 · Smart Classroom',
    category: 'Smart classroom',
    floor: 1,
    y: INTERIOR_DIMS.floorHeight,
    x0: 18.0,
    x1: 27.5,
    z0: -0.5,
    z1: 9.0,
    door: { wall: 'west', x: 18.0, z0: 2.5, z1: 4.7 },
  },
}

/**
 * Configurable university room directory from https://www.iul.ac.in/CS/Infrastructure.aspx.
 * Rooms not directly observed at a surveyed floor position remain marked 'provisional'
 * so verified floor plans can assign them later without inventing unverified placements.
 */
export const BLOCK_B_ROOM_DIRECTORY = [
  ...['B017', 'B117', 'B115', 'B111', 'B217', 'B118-A', 'B015', 'B209', 'B215', 'B211'].map((code) => ({
    code,
    category: 'Smart Classroom',
    status: code === 'B017' || code === 'B117' || code === 'B115' ? 'modeled' : 'provisional',
    floor: code.startsWith('B0') ? 0 : code.startsWith('B2') ? 2 : 1,
  })),
  ...['B008', 'B009', 'B018', 'B027', 'B037', 'B038', 'B039', 'B119', 'B235', 'B108'].map((code) => ({
    code,
    category: 'Classroom',
    status: code === 'B008' || code === 'B009' ? 'modeled' : 'provisional',
    floor: code.startsWith('B0') ? 0 : code.startsWith('B2') ? 2 : 1,
  })),
  ...[
    ['B139', 'CSE Lab 1 · Programming Lab'],
    ['B138', 'CSE Lab 2 · Computer Networks Lab'],
    ['B137', 'CSE Lab 3 · Programming Lab'],
    ['B134', 'Computer Laboratory'],
    ['B133', 'Computer Laboratory'],
    ['B141', 'Computer Laboratory'],
    ['B143', 'Computer Laboratory'],
    ['B121', 'Computer Laboratory'],
    ['B147', 'Computer Laboratory'],
  ].map(([code, detail]) => ({
    code,
    category: 'Laboratory',
    detail,
    status: code === 'B139' ? 'modeled' : 'provisional',
    floor: 1,
  })),
]

/**
 * Map exterior Block B doorway geometry from `src/block-b-layout.js` and `src/places.js`
 * to independent World B interior portals, spawns, and exit thresholds.
 */
export function getBlockBPortals() {
  const blockB = placeById.get('block-b')
  const c = Math.cos(blockB.rotation)
  const s = Math.sin(blockB.rotation)
  const toWorld = (lx, lz) => [
    blockB.x + c * lx + s * lz,
    blockB.z - s * lx + c * lz,
  ]

  return entryDoors.map((doorOffset, index) => {
    const id = index === 0 ? 'west' : 'east'
    const label = index === 0 ? 'West Entrance' : 'East Entrance'
    const localX = frontWing.x + doorOffset

    // Exterior trigger sits inside the open glazed entrance passage (frontEdge - 1.33 inward)
    const [extTrigX, extTrigZ] = toWorld(localX, frontEdge - 2.35)
    // Exterior spawn when leaving Block B sits safely on the paved apron in front of the stair
    const [extExitX, extExitZ] = toWorld(localX, frontEdge + 1.45)

    // Interior door coordinates in World B (centered at doorOffset on the south Reception Area wall)
    const intDoorX = doorOffset
    const intWallZ = RECEPTION_AREA.z1 // +23.2

    return {
      id,
      index,
      label,
      exterior: {
        // World-space trigger box oriented with Block B rotation
        triggerCenter: [extTrigX, extTrigZ],
        triggerHalfWidth: 1.55,
        triggerHalfDepth: 0.95,
        triggerMinY: -0.1,
        triggerMaxY: 2.8,
        rotation: blockB.rotation,
        exitSpawn: [extExitX, extExitZ],
        // Facing outward toward the lawn (+Z local in Block B)
        exitHeading: Math.PI - blockB.rotation,
      },
      interior: {
        // Spawn immediately inside the Reception Area clear of the exit trigger
        spawn: { x: intDoorX, y: INTERIOR_DIMS.groundY, z: intWallZ - 1.65 },
        // Facing north (0 rad = -Z in World B) into the Reception Desk, sofas, and paths
        heading: 0,
        // Exit trigger inside the recessed entrance vestibule
        exitTrigger: {
          x0: intDoorX - 1.55,
          x1: intDoorX + 1.55,
          z0: intWallZ + 0.55,
          z1: intWallZ + 2.35,
          y0: -0.2,
          y1: 2.8,
        },
      },
    }
  })
}

/**
 * Side entrance on the east face of Block B's east wing, by Yuba Coffee and the
 * Library walk (site owner, December 2026). Walking into it enters World B at the
 * east end of the Reception Area, beside the Right Path; the way back out is by
 * the front doors. Block B local metres: the door is centred at z = sideDoor.z on
 * the x = sideDoor.x face.
 */
export const blockBSideDoor = { x: 66, z: 9.4, width: 2.4, height: 2.7 }

export function getBlockBSidePortal() {
  const blockB = placeById.get('block-b')
  const c = Math.cos(blockB.rotation), s = Math.sin(blockB.rotation)
  const { x, z, width } = blockBSideDoor
  // Trigger just outside the door leaves, as deep as a step.
  const lx = x + 0.45
  return {
    id: 'side',
    label: 'Side Entrance',
    exterior: {
      triggerCenter: [blockB.x + c * lx + s * z, blockB.z - s * lx + c * z],
      // Half extents along the oriented rect's own u (Block B x) and v (Block B z).
      triggerHalfWidth: 0.45,
      triggerHalfDepth: width / 2 - 0.2,
      triggerMinY: -0.1,
      triggerMaxY: 2.8,
      rotation: blockB.rotation,
    },
    interior: {
      spawn: { x: RECEPTION_AREA.x1 - 2.2, y: INTERIOR_DIMS.groundY, z: 21.2 },
      // Facing west into the Reception Area (heading as in the front portals).
      heading: -Math.PI / 2,
    },
  }
}

export const INTERIOR_WALK_OUTLINE = [
  [-36, -24],
  [36, -24],
  [36, 28],
  [-36, 28],
]
