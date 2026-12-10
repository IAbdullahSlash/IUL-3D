import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { assembleCampus } from '../src/campus-model.js'
import { siteOutline } from '../src/campus-site.js'
import { modelParts } from '../src/model-kit.js'
import { placeById } from '../src/places.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
import {
  BLOCK_B_ROOM_DIRECTORY,
  COUNSELLING_HALL,
  COUNSELLING_PASSAGE,
  INTERIOR_DIMS,
  RECEPTION_AREA,
  SECONDARY_ROOMS,
  TIERED_CLASSROOM,
  blockBSideDoor,
  getBlockBPortals,
  getBlockBSidePortal,
} from '../src/block-b-interior-layout.js'
import { buildBlockBInteriorData, createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { blockBZoneLabel, createBlockBInteriorWorld, isPointInOrientedRect } from '../src/interior-world.js'
import { createWorldTransition } from '../src/world-transition.js'

const data = buildBlockBInteriorData()
const interiorSpace = createBlockBInteriorSpace(data)

// Build exterior campus collision space to verify exterior portals & exit spawns
const campusScene = new Scene()
const parts = modelParts()
const grounds = assembleCampus(parts, campusScene)
const campusMeshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape },
  count: instances.length,
  getMatrixAt(index, out) {
    out.copy(instances[index][0])
  },
}))
const exteriorSpace = walkSpaceFromScene(siteOutline, campusMeshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()

function walkPath(space, startPose, waypoints, tolerance = 0.25) {
  const pos = { ...startPose }
  for (const [tx, tz] of waypoints) {
    const frames = Math.ceil(Math.hypot(pos.x - tx, pos.z - tz) / 0.06) + 90
    for (let f = 0; f < frames; f++) {
      const dx = tx - pos.x
      const dz = tz - pos.z
      const rem = Math.hypot(dx, dz)
      if (rem < 0.04) break
      const scale = Math.min(1, 0.06 / rem)
      space.advance(pos, dx * scale, dz * scale, 1 / 60, false)
    }
    assert.ok(
      Math.hypot(pos.x - tx, pos.z - tz) <= tolerance,
      `Expected to reach (${tx}, ${tz}), stopped at (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}, y=${pos.y.toFixed(2)})`,
    )
  }
  return pos
}

function tryAdvanceStraight(space, startPose, dx, dz, steps = 40) {
  const pos = { ...startPose }
  for (let i = 0; i < steps; i++) {
    space.advance(pos, dx / steps, dz / steps, 1 / 60, false)
  }
  return pos
}

test('both Block B exterior portals map cleanly to valid exterior and interior spawns', () => {
  const portals = getBlockBPortals()
  assert.equal(portals.length, 2)
  for (const portal of portals) {
    // Exterior entry trigger is reachable by walking into the doorway
    const [tx, tz] = portal.exterior.triggerCenter
    assert.ok(
      isPointInOrientedRect(tx, tz, portal.exterior.triggerCenter, portal.exterior.triggerHalfWidth, portal.exterior.triggerHalfDepth, portal.exterior.rotation),
    )

    // Exterior exit spawn is clear of walls/stairs and outside the entry trigger
    const [ex, ez] = portal.exterior.exitSpawn
    const extRestored = exteriorSpace.spawn([ex, ez], 0)
    assert.ok(extRestored, `Exterior exit spawn clear for ${portal.id}`)
    assert.ok(
      !isPointInOrientedRect(extRestored.x, extRestored.z, portal.exterior.triggerCenter, portal.exterior.triggerHalfWidth, portal.exterior.triggerHalfDepth, portal.exterior.rotation),
      `Exterior exit spawn for ${portal.id} must not overlap entry trigger`,
    )

    // Interior spawn is clear and grounded, and outside interior exit trigger
    const intSpawn = interiorSpace.restore(portal.interior.spawn)
    assert.ok(intSpawn, `Interior spawn clear for ${portal.id}`)
    assert.equal(intSpawn.y, INTERIOR_DIMS.groundY)
    assert.equal(intSpawn.grounded, true)
    const box = portal.interior.exitTrigger
    assert.ok(intSpawn.z < box.z0, `Interior spawn for ${portal.id} must stay clear of exit trigger`)
  }
})

test('walking from both interior spawns enters Reception Area, reaches Counselling Hall, traverses Left & Right paths to Courtyard, and exits cleanly', () => {
  const portals = getBlockBPortals()
  const sofaColors = new Set(RECEPTION_AREA.sofas.map((s) => s.color))
  assert.ok(sofaColors.has('navy') && sofaColors.has('orange'), 'Reception has navy and orange sofas, as photographed')

  for (const portal of portals) {
    const start = interiorSpace.restore(portal.interior.spawn)
    assert.ok(start)
    assert.equal(blockBZoneLabel(start), 'Ground Floor · Reception Area')

    // West portal enters courtyard via Left Path (-16.0); East portal enters via Right Path (+16.0)
    const pathX = portal.id === 'west' ? -16.0 : 16.0
    const inCourt = walkPath(interiorSpace, start, [
      [portal.interior.spawn.x, 21.4],
      [pathX, 21.4],
      [pathX, 11.5],
      [0, 11.5],
      [0, 6.0],
      [0, 0.0], // center of blue sports court
    ])
    assert.ok(Math.abs(inCourt.y - 0.015) < 0.03)
    assert.equal(blockBZoneLabel(inCourt), 'Ground Floor · Central Courtyard')

    // Walk back out through Left/Right path into Reception Area and matching exit vestibule
    const atExit = walkPath(interiorSpace, inCourt, [
      [0, 11.5],
      [pathX, 11.5],
      [pathX, 21.5],
      [portal.interior.spawn.x, 21.5],
      [portal.interior.spawn.x, 24.4],
    ])
    const box = portal.interior.exitTrigger
    assert.ok(
      atExit.x >= box.x0 && atExit.x <= box.x1 && atExit.z >= box.z0 && atExit.z <= box.z1,
      `Reached exit trigger for ${portal.id}`,
    )
  }

  // Reception Area -> Counselling Passage -> Counselling Hall
  const recStart = interiorSpace.restore(portals[1].interior.spawn)
  const inPassage = walkPath(interiorSpace, recStart, [
    [14.0, 21.5],
    [16.0, 19.8],
    [20.4, 19.8],
  ])
  assert.equal(blockBZoneLabel(inPassage), 'Ground Floor · Path to Counselling Hall')
  const inCounselling = walkPath(interiorSpace, inPassage, [
    [COUNSELLING_HALL.x0 + 1.2, 19.6],
    [28.0, 19.6],
    [31.5, 19.6],
  ])
  assert.equal(blockBZoneLabel(inCounselling), 'Ground Floor · Counselling Hall')
  assert.ok(inCounselling.x > COUNSELLING_HALL.x0 && inCounselling.x < COUNSELLING_HALL.x1)

  // Ground-floor rooms via Reception Left Path: B017, B008, B009
  const groundStart = interiorSpace.restore(portals[0].interior.spawn)
  const inB017 = walkPath(interiorSpace, groundStart, [
    [-16.0, 20.0],
    [-16.0, 12.0],
    [-16.0, 3.6],
    [-19.1, 3.6],
    [-19.1, 0.5],
    [-23.0, 0.5],
  ])
  assert.equal(blockBZoneLabel(inB017), 'Ground Floor · Smart Classroom (B017)')

  const inB008 = walkPath(interiorSpace, inB017, [
    [-19.1, 0.5],
    [-19.1, 3.6],
    [-16.0, 3.6],
    [-16.0, -12.0],
    [16.0, -12.0],
    [16.0, -6.0],
    [19.1, -6.0],
    [19.1, -11.5],
    [22.5, -11.5],
  ])
  assert.equal(blockBZoneLabel(inB008), 'Ground Floor · Classroom (B008)')

  const inB009 = walkPath(interiorSpace, inB008, [
    [19.1, -11.5],
    [19.1, -6.0],
    [16.0, -6.0],
    [16.0, 3.5],
    [19.1, 3.5],
    [19.1, 0.2],
    [22.5, 0.2],
  ])
  assert.equal(blockBZoneLabel(inB009), 'Ground Floor · Classroom (B009)')
})

test('climbing courtyard stairs reaches Level 1, Elevated Gallery, Tiered Lecture Hall (B117), B139, and B115', () => {
  const portals = getBlockBPortals()
  const start = interiorSpace.restore(portals[1].interior.spawn)

  // Approach Right Path -> courtyard staircase and climb to Level 1 landing (y = 3.90)
  const topOfStairs = walkPath(interiorSpace, start, [
    [16.0, 20.5],
    [16.0, 11.8],
    [12.3, 11.8],
    [12.3, 8.2],
    [12.3, 2.5], // mid-landing
    [12.3, -3.5], // top landing
    [16.0, -3.5], // Level 1 East gallery
  ])
  assert.ok(Math.abs(topOfStairs.y - INTERIOR_DIMS.floorHeight) < 0.05)
  assert.equal(blockBZoneLabel(topOfStairs), 'Level 1 · Courtyard Gallery')

  // Walk into CSE Lab 1 (B139) and Smart Classroom (B115)
  const inB139 = walkPath(interiorSpace, topOfStairs, [
    [16.0, -6.1],
    [19.1, -6.1],
    [19.1, -11.5],
    [23.0, -11.5],
  ])
  assert.equal(blockBZoneLabel(inB139), 'Level 1 · CSE Lab 1 (B139)')

  const inB115 = walkPath(interiorSpace, inB139, [
    [19.1, -11.5],
    [19.1, -6.1],
    [16.0, -6.1],
    [16.0, 3.6],
    [19.1, 3.6],
    [19.1, 1.2],
    [22.5, 1.2],
  ])
  assert.equal(blockBZoneLabel(inB115), 'Level 1 · Smart Classroom (B115)')

  // Walk onto the Elevated Open Gallery (red columns & railings)
  const onGallery = walkPath(interiorSpace, inB115, [
    [16.0, 3.6],
    [16.0, -16.2],
    [0.0, -16.2],
    [-16.0, -16.2],
  ])
  assert.ok(Math.abs(onGallery.y - INTERIOR_DIMS.floorHeight) < 0.05)
  assert.equal(blockBZoneLabel(onGallery), 'Level 1 · Elevated Gallery')

  // Enter Tiered Lecture Classroom B117 and reach teaching area
  const inLectureFront = walkPath(interiorSpace, onGallery, [
    [-16.0, -3.4],
    [-20.5, -3.4],
    [-25.25, -4.3], // in front of teacher lectern & whiteboard
  ])
  assert.ok(Math.abs(inLectureFront.y - INTERIOR_DIMS.floorHeight) < 0.05)
  assert.equal(blockBZoneLabel(inLectureFront), 'Level 1 · Tiered Lecture Hall (B117)')

  // Climb center stepped aisle up to Tier 5 (rear top row)
  const topTierAisle = walkPath(interiorSpace, inLectureFront, [
    [-25.25, -5.8],
    [-25.25, -13.6],
  ])
  const expectedTopY = TIERED_CLASSROOM.floorY + TIERED_CLASSROOM.tierCount * TIERED_CLASSROOM.tierRise
  assert.ok(
    Math.abs(topTierAisle.y - expectedTopY) < 0.05,
    `Expected top tier y=${expectedTopY}, got ${topTierAisle.y}`,
  )

  // Walk along a stepped seating row between wooden desk and bench to the West aisle
  const zRow2WalkLane = TIERED_CLASSROOM.tiersStartZ - 2 * TIERED_CLASSROOM.tierDepth - 0.77
  const walkedRow = walkPath(interiorSpace, topTierAisle, [
    [-25.25, zRow2WalkLane],
    [-31.6, zRow2WalkLane], // walk across West bench row into West aisle
    [-31.6, -4.2], // walk back down West aisle to front teaching area
    [-20.0, -3.4],
    [-16.0, -3.4], // exit back to Level 1 West Gallery
  ])
  assert.ok(Math.abs(walkedRow.y - INTERIOR_DIMS.floorHeight) < 0.05)
})

test('collision blocks walls, pillars, railings, reception desk, sofas, and tiered benches while allowing Left/Right/Counselling paths', () => {
  // 1. Cannot walk through exterior south wall between Reception entrance doors
  const nearWall = interiorSpace.restore({ x: -10.0, y: 0, z: 22.3 })
  const pushedWall = tryAdvanceStraight(interiorSpace, nearWall, 0, 2.0)
  assert.ok(pushedWall.z < 23.1, `Should be blocked by reception south wall, got z=${pushedWall.z}`)

  // 1b. Central dividing wall between Reception & Courtyard blocks center path (must take Left or Right path)
  const nearDivider = interiorSpace.restore({ x: 0.0, y: 0, z: 15.0 })
  const pushedDivider = tryAdvanceStraight(interiorSpace, nearDivider, 0, -2.0)
  assert.ok(pushedDivider.z > 14.3, `Center wall at z=14.2 must block straight through, got z=${pushedDivider.z}`)

  // 1c. Cannot walk through the curved Reception Desk, a sofa or the planters
  const desk = RECEPTION_AREA.desk
  const deskFront = desk.cz + desk.r
  const inFrontDesk = interiorSpace.restore({ x: desk.cx, y: 0, z: deskFront + 1.2 })
  const pushedDeskRec = tryAdvanceStraight(interiorSpace, inFrontDesk, 0, -2.0)
  assert.ok(pushedDeskRec.z > deskFront, `Should be blocked by Reception Desk, got z=${pushedDeskRec.z}`)
  // Round the end of the arc as well.
  const deskEnd = { x: desk.cx + Math.sin(desk.a1) * (desk.r + 1.0), z: desk.cz + Math.cos(desk.a1) * (desk.r + 1.0) }
  const nearEnd = interiorSpace.restore({ x: deskEnd.x, y: 0, z: deskEnd.z })
  const pushedEnd = tryAdvanceStraight(interiorSpace, nearEnd, -Math.sin(desk.a1) * 2, -Math.cos(desk.a1) * 2)
  assert.ok(Math.hypot(pushedEnd.x - desk.cx, pushedEnd.z - desk.cz) > desk.r - 0.05, 'the desk end blocks too')

  const navySofa = RECEPTION_AREA.sofas.find((s) => s.id === 'navy-west')
  const nearNavy = interiorSpace.restore({ x: navySofa.x - navySofa.w / 2 - 0.6, y: 0, z: navySofa.z })
  const pushedNavy = tryAdvanceStraight(interiorSpace, nearNavy, 2.0, 0)
  assert.ok(pushedNavy.x < navySofa.x - navySofa.w / 2, `Should be blocked by navy sofa, got x=${pushedNavy.x}`)

  const planter = RECEPTION_AREA.planters[0]
  const nearPlanter = interiorSpace.restore({ x: planter.x, y: 0, z: planter.z + 1.0 })
  const pushedPlanter = tryAdvanceStraight(interiorSpace, nearPlanter, 0, -2.0)
  assert.ok(pushedPlanter.z > planter.z + planter.d / 2, `Should be blocked by the planter, got z=${pushedPlanter.z}`)

  // The front lane is clear wall to wall, from z 20.6 to z 21.9.
  for (const laneZ of [20.6, 21.4, 21.9]) {
    const west = interiorSpace.restore({ x: -13.5, y: 0, z: laneZ })
    const east = tryAdvanceStraight(interiorSpace, west, 27, 0, 200)
    assert.ok(east.x > 13.4 && Math.abs(east.z - laneZ) < 0.02, `lane z=${laneZ} reaches x=${east.x.toFixed(2)}, z=${east.z.toFixed(2)}`)
  }

  // The open glass door leaves at the paths block like thin walls, but the lanes at x = ±16 stay open.
  const besideLeaf = interiorSpace.restore({ x: -13.6, y: 0, z: 15.3 })
  const pushedLeaf = tryAdvanceStraight(interiorSpace, besideLeaf, -2.0, 0)
  assert.ok(pushedLeaf.x > -14.3, `the inner door leaf blocks, got x=${pushedLeaf.x}`)

  // 2. Cannot walk through Elevated Gallery red railing off the north open edge
  const onGallery = interiorSpace.restore({ x: 0.0, y: INTERIOR_DIMS.floorHeight, z: -17.5 })
  const pushedRailing = tryAdvanceStraight(interiorSpace, onGallery, 0, -2.5)
  assert.ok(pushedRailing.z > -18.4, `Should be blocked by red gallery railing, got z=${pushedRailing.z}`)

  // 3. Cannot walk through Elevated Gallery cylindrical red column
  const nearCol = interiorSpace.restore({ x: -0.8, y: INTERIOR_DIMS.floorHeight, z: -17.3 })
  const pushedCol = tryAdvanceStraight(interiorSpace, nearCol, 0, -1.5)
  assert.ok(pushedCol.z > -18.0, `Should be blocked by red column, got z=${pushedCol.z}`)

  // 4. Cannot walk through Level 1 courtyard railing into the courtyard void
  const onL1South = interiorSpace.restore({ x: 0.0, y: INTERIOR_DIMS.floorHeight, z: 11.0 })
  const pushedVoid = tryAdvanceStraight(interiorSpace, onL1South, 0, -2.0)
  assert.ok(pushedVoid.z > 10.0, `Should be blocked by L1 courtyard balustrade, got z=${pushedVoid.z}`)

  // 5. Cannot walk straight through a wooden bench desk in Tiered Lecture Hall
  const tier0Y = TIERED_CLASSROOM.floorY + TIERED_CLASSROOM.tierRise
  const inRow0 = interiorSpace.restore({ x: -22.0, y: tier0Y, z: -5.98 })
  assert.ok(inRow0)
  const pushedDesk = tryAdvanceStraight(interiorSpace, inRow0, 0, 1.2)
  assert.ok(pushedDesk.z < -5.5, `Should be blocked by wooden desk, got z=${pushedDesk.z}`)
})

test('world transition prevents duplicate activations, runs callback during black screen, and cools down', async () => {
  const transition = createWorldTransition({ fadeOutMs: 15, fadeInMs: 15, cooldownMs: 80 })
  let switches = 0

  const first = transition.run({
    label: 'Academic Block B',
    onSwitch: () => {
      switches++
      assert.equal(transition.transitioning, true)
    },
  })
  // Duplicate concurrent trigger must be rejected
  const duplicate = await transition.run({
    label: 'Duplicate',
    onSwitch: () => {
      switches++
    },
  })
  assert.equal(duplicate, false)
  assert.equal(await first, true)
  assert.equal(switches, 1)

  // Immediate trigger during cooldown must be rejected
  const duringCooldown = await transition.run({ label: 'Too soon', onSwitch: () => { switches++ } })
  assert.equal(duringCooldown, false)
  assert.equal(switches, 1)

  transition.dispose()
})

test('supplemental university room directory preserves verified codes and provisional statuses', () => {
  const codes = new Set(BLOCK_B_ROOM_DIRECTORY.map((r) => r.code))
  for (const code of ['B017', 'B117', 'B115', 'B008', 'B009', 'B139', 'B138', 'B137']) {
    assert.ok(codes.has(code), `Directory includes ${code}`)
  }
  assert.ok(SECONDARY_ROOMS.B139.title.includes('CSE Lab 1'))
})

test('walking along the Library walk into the Block B side door enters the interior', () => {
  const side = getBlockBSidePortal()
  const b = placeById.get('block-b'), c = Math.cos(b.rotation), s = Math.sin(b.rotation)
  const at = (lx, lz) => [b.x + c * lx + s * lz, b.z - s * lx + c * lz]
  // From the walk two metres out from the door, straight toward it.
  const [sx, sz] = at(blockBSideDoor.x + 2.2, blockBSideDoor.z)
  const start = exteriorSpace.spawn([sx, sz], 0)
  assert.ok(start, 'the walk in front of the side door is standable')
  const [dx, dz] = at(blockBSideDoor.x - 0.2, blockBSideDoor.z)
  const pos = tryAdvanceStraight(exteriorSpace, start, dx - start.x, dz - start.z, 80)
  const world = createBlockBInteriorWorld()
  assert.equal(world.checkExteriorEntry(pos)?.id, 'side', `stopped at ${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}`)
  // Passing along the walk a pace out from the door does not enter.
  const [px, pz] = at(blockBSideDoor.x + 1.6, blockBSideDoor.z)
  assert.equal(world.checkExteriorEntry({ x: px, y: start.y, z: pz }), null)
  const spawn = interiorSpace.restore(side.interior.spawn)
  assert.ok(spawn && spawn.grounded, 'the side entry spawn is clear inside')
  for (const portal of getBlockBPortals()) {
    const box = portal.interior.exitTrigger
    assert.ok(!(spawn.x >= box.x0 && spawn.x <= box.x1 && spawn.z >= box.z0 && spawn.z <= box.z1), 'the side spawn is clear of the exits')
  }
})
