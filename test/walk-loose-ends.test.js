import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene, Vector3 } from 'three'
import { siteOutline } from '../src/campus-site.js'
import { assembleCampus } from '../src/campus-model.js'
import { modelParts } from '../src/model-kit.js'
import { placeById, places } from '../src/places.js'
import { walkSpaceFromScene } from '../src/walk-space.js'
import { seatFromAnchor, standingExit } from '../src/walk-seats.js'
import { benchPose, landmarkZones, showcaseBenches } from '../src/campus-walk-data.js'
import { approachFrame } from '../src/campus-npcs.js'
import { selectLandmarkZone } from '../src/walk-landmarks.js'

const scene = new Scene()
const parts = modelParts()
const grounds = assembleCampus(parts, scene)
const meshes = Array.from(parts.batches.values(), ({ layer, shape, instances }) => ({
  userData: { layer, shape }, count: instances.length,
  getMatrixAt(index, out) { out.copy(instances[index][0]) },
}))
const space = walkSpaceFromScene(siteOutline, meshes, grounds.footprints, placeById.get('block-b'))
grounds.dispose()
const seats = parts.anchors.filter((anchor) => anchor.kind === 'seat').map((anchor, i) => seatFromAnchor(anchor, i))
const showcase = showcaseBenches.map((spot) => {
  const [x, z] = benchPose(spot)
  return { spot, seat: seats.find((seat) => Math.hypot(seat.x - x, seat.z - z) < .3) }
})

// Hedges and shrubs are drawn but are not walk solids, so check them directly.
const plantings = []
for (const { layer, shape, instances } of parts.batches.values())
  if (layer === 'trees' && shape === 'box') for (const [matrix] of instances) plantings.push(new Matrix4().copy(matrix).invert())
function benchInPlanting(x, z, yaw) {
  const local = new Vector3(), sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw)
  for (const along of [-.85, -.4, 0, .4, .85]) for (const across of [-.35, 0, .35]) for (const y of [.3, .6]) {
    for (const inverse of plantings) {
      local.set(x + sx * along + fx * across, y, z + sz * along + fz * across).applyMatrix4(inverse)
      if (Math.max(Math.abs(local.x), Math.abs(local.y), Math.abs(local.z)) <= .5) return true
    }
  }
  return false
}

test('the campus has six to twelve benches; each showcase bench is clear, reachable and faces its walk', () => {
  assert.ok(showcase.every(({ seat }) => seat), 'every authored bench registers a seat')
  assert.ok(seats.length >= 6 && seats.length <= 12, `${seats.length} sittable benches`)
  for (const { spot, seat } of showcase) {
    const ground = space.spawn(seat.approach, .3)
    assert.ok(ground, `bench ${seat.id} can be approached`)
    assert.ok(Math.hypot(ground.x - seat.approach[0], ground.z - seat.approach[1]) < .35, `bench ${seat.id} approach is where it should be`)
    assert.ok(standingExit(seat, ground.y, space.supportAt), `bench ${seat.id} has an exit`)
    assert.equal(benchInPlanting(seat.x, seat.z, seat.facing), false, `bench ${seat.id} is clear of hedges`)
    // A reversed bench would put the sitter's back to the approach walk.
    const { ex, ez, dx, dz } = approachFrame(spot.place)
    const offPath = ([x, z]) => Math.abs((x - ex) * dz - (z - ez) * dx)
    assert.ok(offPath(seat.approach) < offPath([seat.x, seat.z]), `bench ${seat.id} faces its walk`)
  }
})

test('benches on the Campus Lawn are labelled Campus Lawn; every entrance keeps its own label', () => {
  const lawn = placeById.get('garden')
  const lawnZone = landmarkZones.find((zone) => zone.id === 'garden:lawn')
  const lawnSeats = seats.filter((seat) => Math.hypot(seat.x - lawn.x, seat.z - lawn.z) < 40)
  assert.ok(lawnSeats.length >= 2)
  for (const seat of lawnSeats) assert.equal(selectLandmarkZone({ x: seat.x, z: seat.z }, null, landmarkZones).label, 'Campus Lawn')
  for (const place of places.filter((p) => p.entrance)) {
    const [x, z] = place.entrance
    assert.ok(selectLandmarkZone({ x, z }, null, landmarkZones).id.startsWith(place.id), `${place.id} entrance`)
    // Walking straight off the lawn does not carry its label to the entrance.
    assert.ok(selectLandmarkZone({ x, z }, lawnZone, landmarkZones).id.startsWith(place.id), `${place.id} entrance from the lawn`)
  }
})

test('every bench can be stood up from, onto ground at the seat\'s own level', () => {
  for (const seat of seats) {
    const ground = space.spawn(seat.approach, .3)
    assert.ok(ground, `bench ${seat.id} can be approached`)
    const exit = standingExit(seat, ground.y, space.supportAt)
    assert.ok(exit, `bench ${seat.id} has an exit`)
    assert.ok(Math.abs(exit.y - ground.y) <= .42 && space.clear(exit.x, exit.y, exit.z), `bench ${seat.id} exit is standable`)
    // Sitting two metres up (mid-hop), nothing is within a step.
    assert.equal(standingExit(seat, ground.y + 2, space.supportAt), null, `bench ${seat.id} from above`)
  }
})

test('standing up keeps the height of the ground it lands on and skips blocked exits', () => {
  const seat = seatFromAnchor({ x: 0, y: .6, z: 0, yaw: 0 }, 'test')
  const [approach, left] = seat.exits
  // The approach is on a 30 cm platform; the walker must end on top of it.
  const raised = (x, z, y) => ({ x, y: y + .3, z })
  assert.deepEqual(standingExit(seat, 0, raised), { x: approach[0], y: .3, z: approach[1] })
  // Someone standing at the approach sends the walker out by the end of the bench.
  const blocked = ([x, z]) => x === approach[0] && z === approach[1]
  assert.deepEqual(standingExit(seat, 0, (x, z, y) => ({ x, y, z }), blocked), { x: left[0], y: 0, z: left[1] })
  assert.equal(standingExit(seat, 0, () => null), null)
})

test('a support search uses the radius it is given', () => {
  // A wider foot overlaps more of a raised edge, so it never finds lower support than a narrow one.
  for (const seat of seats) {
    const ground = space.spawn(seat.approach, .3)
    for (const [x, z] of seat.exits) {
      const narrow = space.supportAt(x, z, ground.y, .05), wide = space.supportAt(x, z, ground.y, .28)
      if (narrow && wide) assert.ok(narrow.y <= wide.y + 1e-9, `bench ${seat.id} exit ${x},${z}`)
    }
  }
})
