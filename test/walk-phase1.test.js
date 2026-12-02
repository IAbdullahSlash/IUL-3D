import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { arrivalStiffness, cameraTuning, computeFollowPose, createWalkCameraRig, resolveCameraClearance, walkFov } from '../src/walk-camera.js'
import { createWalkSession } from '../src/walk-session.js'
import { createLandmarkTracker, selectLandmarkZone, zoneContains } from '../src/walk-landmarks.js'
import { landmarkZones } from '../src/campus-walk-data.js'
import { placeById } from '../src/places.js'

const open = () => true
const wallAt = (z) => (x, y, pz, radius) => pz + radius < z

function follow(rig, camera, eye, steps, dt, options = {}) {
  let result
  for (let i = 0; i < steps; i++)
    result = rig.update(camera, { eye, heading: 0, pitch: -.1, reach: 4.5, interior: false, clear: open, ...options }, dt)
  return result
}

test('the follow pose sits behind the walker and over the shoulder', () => {
  const boom = computeFollowPose(new Vector3(), { heading: 0, pitch: 0, reach: 4, shoulder: .45 })
  assert.ok(boom.z > 3.9 && Math.abs(boom.x - .45) < 1e-9, 'heading 0 looks toward -z, so the camera is at +z')
  assert.ok(boom.y > 0)
})

test('the pivot lags a moving walker by the same distance at 30, 60 and 120 Hz', () => {
  const lags = [30, 60, 120].map((hz) => {
    const rig = createWalkCameraRig(), camera = new PerspectiveCamera(), eye = new Vector3(0, 1.6, 0)
    rig.resetToPose(eye)
    const dt = 1 / hz
    for (let i = 0; i < hz * 2; i++) {
      eye.z -= 2.75 * dt
      rig.update(camera, { eye, heading: 0, pitch: 0, reach: 4.5, interior: false, clear: open }, dt)
    }
    return camera.position.z - eye.z
  })
  const steady = 4.5 + 2.75 / cameraTuning.follow
  for (const lag of lags) assert.ok(Math.abs(lag - steady) < .06, `lag ${lag} is near ${steady}`)
  assert.ok(Math.max(...lags) - Math.min(...lags) < .05, 'frame rate does not change the feel')
})

test('steady view removes the lag and turning the view is immediate', () => {
  const rig = createWalkCameraRig(), camera = new PerspectiveCamera(), eye = new Vector3(0, 1.6, 0)
  rig.resetToPose(eye)
  eye.set(3, 1.6, 0)
  follow(rig, camera, eye, 1, 1 / 60, { steady: true })
  assert.ok(Math.abs(camera.position.x - 3 - cameraTuning.shoulder) < 1e-6)
  follow(rig, camera, eye, 1, 1 / 60, { steady: true, heading: Math.PI / 2 })
  assert.ok(camera.position.x < 3 - 4, 'a quarter turn swings the camera in one frame')
})

test('a wall shortens the boom at once and it lengthens again smoothly', () => {
  const rig = createWalkCameraRig(), camera = new PerspectiveCamera(), eye = new Vector3(0, 1.6, 0)
  rig.resetToPose(eye)
  follow(rig, camera, eye, 1, 1 / 60, { clear: wallAt(1.5) })
  assert.ok(camera.position.z < 1.5, 'the first frame is already clear of the wall')
  const blocked = camera.position.z
  follow(rig, camera, eye, 3, 1 / 60)
  assert.ok(camera.position.z > blocked && camera.position.z < 4, 'restores gradually')
  follow(rig, camera, eye, 120, 1 / 60)
  assert.ok(camera.position.z > 4.4)
  assert.equal(resolveCameraClearance(open, eye, new Vector3(0, 1.6, 5)), 1)
})

test('an arrival starts high and behind, settles within two seconds and can be skipped', () => {
  assert.equal(arrivalStiffness(0), 3)
  assert.equal(arrivalStiffness(5), 12)
  const rig = createWalkCameraRig(), camera = new PerspectiveCamera(), eye = new Vector3(0, 1.6, 0)
  rig.beginArrival(eye, 0)
  follow(rig, camera, eye, 1, 1 / 60)
  assert.ok(camera.position.y > 6 && camera.position.z > 8, 'starts above and behind')
  follow(rig, camera, eye, 150, 1 / 60)
  assert.equal(rig.arriving, false)
  assert.ok(camera.position.y < 2.7 && Math.abs(camera.position.z - 4.45) < .2)
  rig.beginArrival(eye, 0)
  rig.skipArrival()
  follow(rig, camera, eye, 1, 1 / 60)
  assert.ok(camera.position.y < 2.7)
})

test('portrait views widen and comfort view narrows the field of view', () => {
  assert.equal(walkFov(1.6, false), 57)
  assert.equal(walkFov(.6, false), 68)
  assert.equal(walkFov(1.6, true), 45)
})

test('the walk session gives the camera one owner and refuses impossible jumps', () => {
  const changes = []
  const session = createWalkSession((state) => changes.push(state))
  assert.equal(session.owner, 'map')
  assert.equal(session.transition('traveling'), false, 'cannot fly before walking')
  assert.ok(session.transition('arriving'))
  assert.equal(session.owner, 'walk')
  assert.ok(session.transition('traveling'))
  assert.equal(session.owner, 'flight')
  assert.equal(session.transition('replaying'), false)
  assert.ok(session.transition('exploring'))
  assert.ok(session.transition('replaying'))
  assert.equal(session.owner, 'replay')
  assert.ok(session.transition('overview'))
  assert.deepEqual(changes, ['arriving', 'traveling', 'exploring', 'replaying', 'overview'])
})

test('landmark zones cover named places and prefer small spots over buildings', () => {
  for (const id of ['gate', 'garden', 'cafeteria', 'library', 'block-d']) {
    const place = placeById.get(id)
    const zone = selectLandmarkZone({ x: place.x, z: place.z }, null, landmarkZones)
    assert.ok(zone, `${id} is named`)
  }
  const library = placeById.get('library')
  assert.equal(selectLandmarkZone({ x: library.x, z: library.z }, null, landmarkZones).label, 'Central Library')
  const auditorium = placeById.get('auditorium')
  assert.equal(selectLandmarkZone({ x: auditorium.x, z: auditorium.z }, null, landmarkZones).id, 'auditorium')
  const avenue = landmarkZones.find((zone) => zone.id === 'drive:Main avenue')
  const [a, b] = avenue.points
  assert.ok(zoneContains(avenue, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
})

test('the place label waits half a second and holds three metres past a boundary', () => {
  const zones = [
    { id: 'a', label: 'A', priority: 1, kind: 'rect', x: 0, z: 0, rotation: 0, hw: 10, hd: 10 },
    { id: 'b', label: 'B', priority: 1, kind: 'rect', x: 25, z: 0, rotation: 0, hw: 10, hd: 10 },
  ]
  const tracker = createLandmarkTracker(zones)
  assert.equal(tracker.update({ x: 0, z: 0 }, 0).id, 'a')
  // Just past A's edge, inside the exit margin and not yet in B: A holds.
  assert.equal(tracker.update({ x: 12, z: 0 }, 1).id, 'a')
  // Into B: the label changes only after the dwell.
  assert.equal(tracker.update({ x: 16, z: 0 }, 2).id, 'a')
  assert.equal(tracker.update({ x: 16, z: 0 }, 2.3).id, 'a')
  assert.equal(tracker.update({ x: 16, z: 0 }, 2.55).id, 'b')
  tracker.reset()
  assert.equal(tracker.update({ x: 0, z: 0 }, 3).id, 'a', 'after a jump the new place shows at once')
})
